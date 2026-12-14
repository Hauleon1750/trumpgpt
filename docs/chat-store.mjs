// One local, opt-in snapshot per installation. User text is always plain text.
// No drafts, responses, archive documents, management records or attachments.
import {modes} from "./comedy.mjs";
import {lineFor,pools} from "./repertoire.mjs";
import {suggestions} from "./chat-text.mjs";
import {strategies} from "./conversation.mjs";

export const limits=Object.freeze({rooms:8,perRoom:60,total:240,question:1000,chars:1600000});
const scenes=Object.keys(modes);
const blank=id=>({id,turns:[]});
export function emptyBook() {
  return {scene:"qa",strategy:"comedy",rooms:Object.fromEntries(scenes.map(s=>[s,[blank(1)]]))};
}
export const active=book=>book.rooms[book.scene][0];
export function countTurns(book) {
  return Object.values(book.rooms).flat().reduce((n,room)=>n+room.turns.length,0);
}
export function limitReason(book) {
  if (active(book).turns.length>=limits.perRoom) return "roomFull";
  if (countTurns(book)>=limits.total) return "bookFull";
  return "";
}
export function beginRoom(book) {
  const rooms=book.rooms[book.scene];
  if (rooms.length>=limits.rooms) throw new Error("tooMany");
  rooms.unshift(blank(1+Math.max(...rooms.map(room=>room.id))));
}
export function chooseRoom(book,id) {
  const rooms=book.rooms[book.scene];
  const index=rooms.findIndex(room=>room.id===id);
  if (index===-1) throw new Error("missing");
  rooms.unshift(...rooms.splice(index,1));
}
export function dropRoom(book,id) {
  const rooms=book.rooms[book.scene].filter(room=>room.id!==id);
  book.rooms[book.scene]=rooms.length ? rooms : [blank(1)];
}
export function dropTurn(book,id) {
  const room=active(book);
  room.turns=room.turns.filter(t=>t.id!==id);
  // A follow-up can no longer consult a deleted question or attach to another one.
  for (const t of room.turns) if (t.root===id) t.root=0;
}

function check(ok) {
  if (!ok) throw new Error("corrupt");
}
function shape(value,keys) {
  check(value && Object.getPrototypeOf(value)===Object.prototype &&
    Object.keys(value).length===keys.length && keys.every(k=>Object.hasOwn(value,k)));
}
const validId=id=>Number.isSafeInteger(id) && id>0 && id<Number.MAX_SAFE_INTEGER;
const fields=["id","question","preset","strategy","topic","intent","root","joke","quote","view"];
const views=["idle","shown","hidden","miss","end","unavailable"];
function validateRoom(scene,room) {
  shape(room,["id","turns"]);
  check(validId(room.id) && Array.isArray(room.turns) && room.turns.length<=limits.perRoom);
  let last=0;
  const roots=new Map();
  for (const turn of room.turns) {
    shape(turn,fields);
    const {id,question,preset,strategy,topic,intent,root,joke,quote,view}=turn;
    check(validId(id) && id>last);
    last=id;
    check(typeof question==="string" && question.trim()===question && question.length && question.length<=limits.question);
    check(strategies.includes(strategy) && views.includes(view));
    check(typeof preset==="boolean" && (!preset || suggestions(scene,strategy).some(([en])=>en===question)));
    check(typeof topic==="string" && pools.has(scene+"/"+topic) && ["new","why","doubt","more","source"].includes(intent));
    check(root===id || (intent!=="new" && (root===0 || (roots.has(root) && roots.get(root)===topic))));
    if (root===id) roots.set(root,topic);
    const line=lineFor(joke);
    if (line?.parent) check(["why","doubt"].includes(intent));
    check(joke==="" || (line?.scene===scene && line.topic===topic && strategy!=="quote" && intent!=="source"));
    check(view!=="idle" || (strategy==="comedy" && !!joke));
    check(typeof quote==="string" && (!quote || /^[a-z0-9-]{1,100}$/.test(quote)));
    check(Boolean(quote)===(view==="shown" || view==="hidden"));
  }
}

function validate(book) {
  shape(book,["scene","strategy","rooms"]);
  check(scenes.includes(book.scene) && strategies.includes(book.strategy));
  shape(book.rooms,scenes);
  for (const scene of scenes) {
    const rooms=book.rooms[scene];
    check(Array.isArray(rooms) && rooms.length>0 && rooms.length<=limits.rooms);
    const ids=new Set();
    for (const room of rooms) {
      validateRoom(scene,room);
      check(!ids.has(room.id));
      ids.add(room.id);
    }
  }
  check(countTurns(book)<=limits.total);
}

export function encode(book) {
  validate(book);
  const raw=JSON.stringify({version:1,book});
  if (raw.length>limits.chars) throw new Error("capacity");
  return raw;
}
export function decode(raw) {
  check(typeof raw==="string" && raw.length<=limits.chars);
  let data;
  try { data=JSON.parse(raw); } catch { throw new Error("corrupt"); }
  shape(data,["version","book"]);
  if (data.version!==1) throw new Error("unsupported");
  validate(data.book);
  return data.book;
}

// Keep the database distinct from the candidate manager, even on a shared Pages host.
export const chatName="trumpgpt:"+encodeURIComponent(new URL("./",import.meta.url).href)+":conversations";
const table="history", key="opt-in";
export function openHistory(onClose=()=>{}) {
  return new Promise((resolve,reject)=>{
    let expired=false;
    const fail=()=>{expired=true; clearTimeout(timer); reject(new Error("storage"));};
    const timer=setTimeout(fail,4500);
    let request;
    try { request=indexedDB.open(chatName,1); } catch { return fail(); }
    request.onblocked=request.onerror=fail;
    request.onupgradeneeded=()=>request.result.createObjectStore(table);
    request.onsuccess=()=>{
      const db=request.result;
      clearTimeout(timer);
      if (expired) return db.close();
      db.onversionchange=()=>{db.close();onClose();};
      db.onclose=onClose;
      resolve(db);
    };
  });
}

// Read, compare and write in a single transaction. A stale tab must never
// undo a deletion, re-enable saving or overwrite another tab's snapshot.
function transact(db,write,expected,next) {
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(table,write ? "readwrite":"readonly");
    const store=tx.objectStore(table);
    let value,reason;
    tx.oncomplete=()=>resolve(value);
    tx.onabort=()=>reject(reason || tx.error || new Error("storage"));
    const read=store.get(key);
    read.onsuccess=()=>{
      value=read.result;
      if (!write) return;
      // IndexedDB clones objects on read. An explicit recovery can remove a
      // non-string damaged value, never a newer snapshot or an absent value.
      const malformed=v=>v!==undefined && typeof v!=="string";
      const clearingDamage=next===undefined && malformed(value) && malformed(expected);
      if (value!==expected && !clearingDamage) {
        reason=new Error("conflict");
        tx.abort();
        return;
      }
      value=next;
      if (next===undefined) store.delete(key);
      else store.put(next,key);
    };
  });
}
export const readHistory=db=>transact(db,false);
export const writeHistory=(db,expected,book)=>transact(db,true,expected,encode(book));
export const eraseHistory=(db,expected)=>transact(db,true,expected,undefined);
