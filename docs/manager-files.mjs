import {cleanFields, duplicateIndex, invalid, keysOnly, localRow, plainObject, publicKeys, roleKeys} from "./manager-data.mjs";

export const MAX_IMAGE = 5 * 1024 * 1024;
export const MAX_FILE = 32 * 1024 * 1024;
export const MAX_ROWS = 500;
const backupType = "trumpgpt-local-backup";
const localKeys = [...publicKeys,"state","note","deleted","created","updated","image"];
const encoder = new TextEncoder();

// Reject huge dimensions before handing compressed data to a mobile image decoder.
function dimensions(bytes, mime) {
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if (bytes.length < 24) invalid("image");
  if (mime === "image/png" && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a &&
      view.getUint32(12) === 0x49484452 && view.getUint32(bytes.length - 8) === 0x49454e44) {
    return [view.getUint32(16),view.getUint32(20)];
  }
  if (mime === "image/jpeg" && view.getUint16(0) === 0xffd8 && view.getUint16(bytes.length - 2) === 0xffd9) {
    let i = 2;
    while (i + 9 < bytes.length && bytes[i] === 0xff) {
      while (bytes[i] === 0xff) i++;
      const marker = bytes[i++];
      if (marker === 0xda || i+7 > bytes.length) break;
      if ([0xc0,0xc1,0xc2].includes(marker)) return [view.getUint16(i+5),view.getUint16(i+3)];
      const length = view.getUint16(i);
      if (length < 2) break;
      i += length;
    }
  }
  invalid("image");
}

export async function checkedImage(blob) {
  if (!(blob instanceof Blob) || blob.size > MAX_IMAGE || !["image/jpeg","image/png"].includes(blob.type)) invalid("image");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const [width,height] = dimensions(bytes,blob.type);
  if (!width || !height || width*height > 20000000 || Math.max(width,height) > 16384) invalid("image");
  // Keep original bytes, not File metadata or a user-supplied filename.
  const image = new Blob([bytes],{type:blob.type});
  if (typeof Image !== "undefined") {
    const url = URL.createObjectURL(image);
    try {
      const preview = new Image();
      preview.src = url;
      await preview.decode();
      if (preview.naturalWidth*preview.naturalHeight !== width*height) invalid("image");
    } catch { invalid("image"); }
    finally { URL.revokeObjectURL(url); }
  }
  return image;
}

async function encodeImage(image) {
  const bytes = new Uint8Array(await image.arrayBuffer());
  let data = "";
  // A multiple of three avoids padding in the middle of the base64 stream.
  for (let i = 0; i < bytes.length; i += 24576) {
    data += btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));
  }
  return {type:image.type,data};
}

async function decodeImage(value) {
  if (value === null) return null;
  keysOnly(value,["type","data"]);
  if (typeof value.data !== "string" || value.data.length > 4*Math.ceil(MAX_IMAGE/3) ||
      !["image/jpeg","image/png"].includes(value.type)) invalid("image");
  let binary;
  try { binary = atob(value.data); } catch { invalid("image"); }
  if (btoa(binary) !== value.data) invalid("image");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  return checkedImage(new Blob([bytes],{type:value.type}));
}

function privateFields(row,image) {
  const {state,note,deleted,created,updated} = row;
  return {...cleanFields(row),state,note,deleted,created,updated,image};
}

// Reserve the envelope too. A local library must always fit its own mobile backup format.
export function backupSize(rows) {
  let bytes = 256;
  for (const row of rows) {
    const image = row.image ? {type:row.image.type,data:""} : null;
    bytes += 1 + encoder.encode(JSON.stringify(privateFields(row,image))).length;
    if (image) bytes += Math.ceil(row.image.size/3)*4;
  }
  return bytes;
}

async function digest(items) {
  const result = await crypto.subtle.digest("SHA-256",encoder.encode(JSON.stringify(items)));
  return Array.from(new Uint8Array(result),v => v.toString(16).padStart(2,"0")).join("");
}

// Deliberately not a CLI 'records' envelope. This unencrypted file is for private restoration only.
export async function backup(rows) {
  if (!rows.length) invalid("selection");
  if (rows.length > MAX_ROWS || backupSize(rows) > MAX_FILE) invalid("capacity");
  const items = [];
  for (const row of rows) {
    items.push(privateFields(row,row.image ? await encodeImage(row.image) : null));
  }
  return JSON.stringify({format:backupType,version:1,items,sha256:await digest(items)});
}

// A digest can detect accidental changes, never grant trust. Recheck every field on restore.
export async function parseFile(text) {
  if (typeof text !== "string" || text.length > MAX_FILE || encoder.encode(text).length > MAX_FILE) invalid("file");
  let data;
  try { data = JSON.parse(text.replace(/^\uFEFF/,"")); } catch { invalid("json"); }
  const restoring = data?.format === backupType;
  let values;
  if (restoring) {
    keysOnly(data,["format","version","items","sha256"]);
    if (data.version !== 1) invalid("format");
    values = data.items;
  } else if (Array.isArray(data)) values = data;
  else {
    keysOnly(data,["schemaVersion","records"]);
    if (data.schemaVersion !== undefined && data.schemaVersion !== 1) invalid("format");
    values = data.records;
  }
  if (!Array.isArray(values) || !values.length || values.length > MAX_ROWS) invalid("file");
  if (restoring && data.sha256 !== await digest(values)) invalid("checksum");
  const rows = [], ids = new Set();
  for (const raw of values) {
    try {
      if (!plainObject(raw)) invalid("format");
      let row;
      if (restoring) {
        keysOnly(raw,[...localKeys,...roleKeys]);
        if (localKeys.some(k => !Object.hasOwn(raw,k))) invalid("format");
        row = localRow({...raw,image:await decodeImage(raw.image)});
      } else {
        keysOnly(raw,[...publicKeys,...roleKeys,"verification","receipt","status","state"]);
        row = localRow(cleanFields(raw)); // no imported state, approval, notes or attachment
      }
      if (ids.has(row.id)) invalid("duplicateId");
      ids.add(row.id);
      rows.push(row);
    } catch (error) {
      error.recordNumber = rows.length + 1;
      throw error;
    }
  }
  return {restoring,rows};
}

export function previewImport(input,local,published) {
  const index = duplicateIndex([...published,...local]);
  const localIds = new Map(local.map(r => [r.id,r]));
  const publicIds = new Set(published.map(r => r.id));
  return input.rows.map(row => {
    const conflict = index.check(row);
    const prior = input.restoring && localIds.get(row.id);
    const locked = publicIds.has(row.id) || (conflict?.reason === "id" && !prior);
    index.add(row);
    return {row,conflict,locked,replace:prior?.revision};
  });
}
