import {test} from "node:test";
import assert from "node:assert/strict";
import {excerptCard,comedyCard,wrap} from "../docs/share.mjs";
import {speakers} from "../docs/archive-data.mjs";
import {jokes,callbacks} from "../docs/repertoire.mjs";
import {records} from "./chat-score.mjs";

test("share formats preserve the same reviewed byline and verbatim quote, no guessed authority",()=>{
  for (const r of records) {
    for (const lang of ["en","zh","both"]) {
      const c=excerptCard(r,lang);
      assert.equal(c.url,r.source);
      assert.ok(c.byline.includes(lang==="zh" ? speakers[r.speaker] : r.speaker));
      assert.ok(c.label.endsWith(r.date));
      assert.equal(c.original,lang==="zh" ? "" : r.english);
      assert.equal(c.translation,lang==="en" ? "" : r.translation);
      if (lang!=="en") assert.ok(c.context.includes(r.context.zh));
      if (lang!=="zh") assert.ok(c.context.includes(r.context.en));
    }
  }
  const row=records[0];
  assert.throws(()=>excerptCard({...row,verification:{status:"candidate"}},"both"));
  assert.throws(()=>excerptCard({...row,source:"https://example.org/"},"en"));
});

test("comedy cards explicitly disavow authenticity, have no citation and include only the selected joke",()=>{
  for (const j of [...jokes.values(),...callbacks.values()]) {
    const c=comedyCard([j.en,j.zh],"both");
    assert.match(c.heading,/FICTIONAL SATIRE.*虚构/);
    assert.match(c.context[0],/Not a real quotation.*并非真实引言/);
    assert.equal(c.original,j.en);
    assert.equal(c.translation,j.zh);
    assert.equal(c.url,undefined);
    assert.equal(c.source,undefined);
    assert.equal(c.byline,"Fictional president · 虚构总统");
  }
});

test("layout preserves every character of names, long URLs, CJK and verbatim excerpts",()=>{
  const size=text=>[...text].length;
  for (const row of records) for (const text of [row.english,row.translation,row.source,row.context.zh,row.context.en]) {
    for(const width of [14,38]) {
      const lines=wrap(text,size,width);
      assert.equal(lines.join(""),text);
      assert.ok(lines.every(s=>size(s)<=width));
    }
  }
});
