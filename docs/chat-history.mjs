import {decode,openHistory,readHistory,writeHistory,eraseHistory} from "./chat-store.mjs";
import {invalidCitations} from "./conversation.mjs";

// One writer per page, with atomic comparison across tabs in chat-store.
// Normal writes may be coalesced. Consent, erase and recovery are explicit.
export function historyController(onChange) {
  let db,revision,dirty=false;
  const state={enabled:false,busy:false,error:""};
  function failure(key) {
    state.error=key;
    dirty=false;
    onChange();
  }
  async function restore() {
    try {
      db=await openHistory(()=>failure("storage"));
      revision=await readHistory(db);
      if (revision===undefined) return null;
      const book=decode(revision);
      state.enabled=true;
      return book;
    } catch(e) {
      state.error=["corrupt","unsupported"].includes(e.message) ? e.message : "storage";
      return null;
    }
  }
  function verify(book,records) {
    const invalid=Object.values(book.rooms).flat().flatMap(room=>invalidCitations(room.turns,records));
    if (!invalid.length) return;
    // Retain readable messages, hide mismatches and leave the disk copy untouched.
    for (const turn of invalid) { turn.quote=""; turn.view="miss"; }
    state.enabled=false;
    failure("corrupt");
  }
  async function commit(book,operation="save") {
    const ordinary=operation==="save";
    if (ordinary && (!state.enabled || state.error)) return false;
    if (state.busy) {
      if (ordinary) dirty=true;
      return false;
    }
    if (!db || state.error && !(operation==="clear" && state.error==="corrupt") &&
      !(state.error==="failed" && ["off","clear"].includes(operation))) return false;
    state.busy=true;
    onChange();
    try {
      if (operation==="off" || (operation==="clear" && !state.enabled)) {
        revision=await eraseHistory(db,revision);
        state.enabled=false;
        dirty=false;
      } else {
        do {
          dirty=false;
          revision=await writeHistory(db,revision,book);
          state.enabled=true;
        } while (dirty);
      }
      state.error="";
      return true;
    } catch(e) {
      failure(e.message==="conflict" ? "conflict" : "failed");
      return false;
    } finally {
      state.busy=false;
      onChange();
    }
  }
  return {restore,state,commit,verify};
}
