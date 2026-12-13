// All writes go to a private local queue. The public catalogue is a separate, explicit export.
import {createHash} from "node:crypto";
import {existsSync, readFileSync, mkdirSync, writeFileSync, renameSync} from "node:fs";
import {dirname,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {collection,fingerprint,govInfo,govRights,isVerified,sections,validDate} from "../docs/archive-data.mjs";
import {cleanFields,roleKeys,sourceURL,types} from "../docs/manager-data.mjs";

const project = fileURLToPath(new URL("../",import.meta.url));
const read = file => JSON.parse(readFileSync(file,"utf8"));
const hash = data => createHash("sha256").update(JSON.stringify(data)).digest("hex");
const format = obj => JSON.stringify(obj,null,2) + "\n";
const fail = message => { throw Error(message); };
const required = (value,key) => {
  if (typeof value !== "string" || !value.trim()) fail("Missing " + key);
  return value.trim();
};

function candidate(row) {
  const out = {};
  for (const field of ["source","english","translation","date","speaker","publisher","platform","kind","section"]) {
    out[field] = required(row?.[field],field);
  }
  const url = new URL(out.source);
  if (url.protocol !== "https:" || url.username || url.password) fail("Use an HTTPS source without credentials");
  if (!validDate(out.date)) fail("Invalid date");
  if (!Object.keys(sections).includes(out.section)) fail("Invalid section");
  if (!Object.hasOwn(types,out.kind)) fail("Invalid kind");
  if (out.english.split(/\s+/).length > 35 || out.english.length > 350) fail("Excerpt too long");
  if (!/[A-Za-z]/.test(out.english) || !/\p{Script=Han}/u.test(out.translation)) fail("Check languages");
  for (const field of ["document","context","topics"]) {
    out[field] = {};
    for (const lang of ["en","zh"]) {
      const value = row[field]?.[lang];
      if (field === "topics") {
        if (!Array.isArray(value) || !value.length) fail("Missing topics." + lang);
        out[field][lang] = value.map(term => required(term,"topic"));
      } else out[field][lang] = required(value,field+"."+lang);
    }
  }
  const id = row.id ?? "q-" + hash([url.href,fingerprint(out.english)]).slice(0,20);
  if (typeof id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(id)) fail("Invalid ID");
  // Never inherit a verification status, approval, credentials or arbitrary extra fields.
  const extra = Object.fromEntries(roleKeys.map(key => [key,row[key]]));
  const clean = cleanFields({id,...out,...extra});
  sourceURL(clean.source,{sharing:true});
  return {id,...out,...Object.fromEntries(roleKeys.filter(k=>clean[k]).map(k=>[k,clean[k]])),verification:{status:"candidate"}};
}

function evidence(row,sources) {
  const source = sources[row.source];
  // A transcript can have many excerpts with different paragraph references.
  const documentRoles = roleKeys.filter(k => k !== "locator" || row.platform !== govInfo);
  if (!isVerified(row) || !source?.attributionNote?.trim() ||
      source.rights !== (row.platform === govInfo ? govRights : new URL("/copyright/",row.source).href) ||
      ["speaker","kind","date","platform","publisher",...documentRoles].some(k => source[k] !== row[k])) {
    fail("Not eligible for publication. Check source, rights and attribution for " + row.id);
  }
  if (row.platform === govInfo) {
    // The editor must record both the precise paragraph and the preceding speaker label.
    // A valid URL or a different reviewed quotation in the same transcript is insufficient.
    const anchor = source.excerpts?.[row.id];
    const fields = [row.english,row.translation,row.document.en,row.document.zh,row.context.en,row.context.zh];
    if (Object.hasOwn(row,"locator")) fields.push(row.locator);
    const digest = hash(fields);
    if (!/^[0-9a-f]{64}$/.test(source.textSha256) || !anchor ||
        !Number.isSafeInteger(anchor.turn) || !Number.isSafeInteger(anchor.paragraph) ||
        anchor.turn < 1 || anchor.turn > anchor.paragraph || anchor.sha256 !== digest) {
      fail("Missing or changed reviewed DCPD excerpt: " + row.id);
    }
  }
  return hash([row,source]);
}

export function review(command,queue,published,sources,args = []) {
  const find = id => queue.find(r => r.id === id);
  const checkUnique = records => {
    const ids = new Set(), texts = new Set();
    for (const r of records) {
      const key = fingerprint(r.english);
      if (ids.has(r.id) || texts.has(key)) fail("Duplicate ID or excerpt: " + r.id);
      ids.add(r.id);
      texts.add(key);
    }
  };
  const [id,detail] = args;
  if (command === "import") {
    const input = Array.isArray(id) ? id : id?.records;
    if (!Array.isArray(input) || !input.length) fail("Expected a non-empty records array");
    const batch = input.map(candidate);
    checkUnique([...published,...batch]);
    checkUnique([...queue,...batch]);
    return [...queue,...batch];
  }
  if (command === "approve") {
    const item = find(id);
    if (item?.verification.status !== "candidate") fail("Expected a pending ID");
    if (!validDate(detail) || detail > new Date().toISOString().slice(0,10)) fail("Invalid review date");
    const row = {...candidate(item),verification:{status:"verified",checked:detail}};
    const approved = {...row,receipt:evidence(row,sources)};
    return queue.map(r => r.id === id ? approved : r);
  }
  if (command === "withdraw") {
    const item = find(id) ?? published.find(r => r.id === id);
    if (!item) fail("Unknown ID");
    const row = {...candidate(item),verification:{status:"withdrawn",reason:required(detail,"reason")}};
    return [...queue.filter(r => r.id !== id),row];
  }
  if (command === "build") {
    checkUnique(queue);
    const result = new Map(published.map(r => [r.id,r]));
    for (const item of queue) {
      const state = item.verification.status;
      if (state === "candidate") continue;
      if (state === "withdrawn") {
        const previous = result.get(item.id);
        if (previous && previous.english !== item.english) fail("Withdrawal does not match published ID");
        result.delete(item.id);
        continue;
      }
      if (state !== "verified") fail("Unknown status");
      const row = {...candidate(item),verification:{status:"verified",checked:item.verification.checked}};
      if (evidence(row,sources) !== item.receipt) fail("Review changed. Recheck " + item.id);
      const previous = result.get(item.id);
      if (previous && previous.english !== row.english) fail("Conflicting ID");
      result.set(item.id,row);
    }
    const rows = [...result.values()];
    checkUnique(rows);
    if (collection({schemaVersion:1,records:rows}).length !== rows.length) fail("Invalid publication");
    for (const r of rows) evidence(r,sources);
    return rows;
  }
  fail("Expected import FILE, approve ID YYYY-MM-DD, withdraw ID REASON, export, list or build");
}

export function main([command,...args],root = project) {
  const file = resolve(root,"review/candidates/queue.json");
  const queue = existsSync(file) ? read(file).records : [];
  const published = read(resolve(root,"docs/data/quotes.json")).records;
  const sources = read(resolve(root,"review/sources.json"));
  if (command === "list") {
    return queue.map(row => [row.id,row.verification.status,row.date,row.speaker].join(" ")).join("\n") + "\n";
  }
  if (command === "import") args[0] = read(args[0]);
  const records = command === "export" ? queue : review(command,queue,published,sources,args);
  if (["build","export"].includes(command)) {
    return format({schemaVersion:1,records});
  }
  mkdirSync(dirname(file),{recursive:true,mode:0o700});
  const tmp = file + "." + process.pid;
  writeFileSync(tmp,format({schemaVersion:1,records}),{flag:"wx",mode:0o600});
  renameSync(tmp,file);
  return records.length + " records in private queue. Public archive unchanged.\n";
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.stdout.write(main(process.argv.slice(2))); }
  catch (e) { console.error(e.message); process.exitCode = 1; }
}
