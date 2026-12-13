"""Exercise the source verifier locally, with a synthetic test layout around one published excerpt."""
from pathlib import Path
import hashlib
import json
import runpy
import unittest

ROOT = Path(__file__).resolve().parents[1]
check = runpy.run_path(str(ROOT/'scripts/verify-sources.py'))['dcpd']
row = next(r for r in json.loads((ROOT/'docs/data/quotes.json').read_text())['records'] if r['id']=='2026-golfers')
source = json.loads((ROOT/'review/sources.json').read_text())[row['source']]
lines = ['DCPD202600646','Administration of Donald J. Trump, 2026',row['document']['en'],'September 27, 2026',
         'The President.','Q.','The President. '+row['english'],'NOTE: The President spoke …','DCPD Number: DCPD202600646.']
text = '\n'.join(lines)
sample = dict(source,textSha256=hashlib.sha256(text.encode()).hexdigest())


class EvidenceTest(unittest.TestCase):
    def test_transcript_binding(self):
        check(row,sample,text)
        for data in [text.replace('Q.','change'),text.replace(row['english'],''),
                     text.replace('September 27','October 1'),text.replace('The President. ','Q. '),
                     text.replace('Q.',row['english']),text.replace('646','999'),
                     text.replace('…','Audio was not available for verification.')]:
            with self.assertRaises(ValueError):
                check(row,sample,data)

    def test_another_speaker_or_intervening_turn_fails_even_with_updated_digest(self):
        for other in ['Q.','The First Lady.','Vice President.','Mr. Example.','Child.']:
            data=text.replace('The President.\nQ.', 'The President. Test\n'+other+' Test').replace('The President. '+row['english'],row['english'])
            anchor=dict(sample['excerpts'][row['id']],turn=1)
            review=dict(sample,textSha256=hashlib.sha256(data.encode()).hexdigest(),excerpts={row['id']:anchor})
            with self.assertRaisesRegex(ValueError,'Intervening'):
                check(row,review,data)

    def test_metadata_must_match_the_selected_evidence(self):
        for delta in [dict(speaker='Mike Pence'),dict(english='Changed'),dict(translation='错误译文'),
                      dict(date='2026-09-28'),dict(kind='prepared'),dict(context={'en':'Unknown','zh':'不明'})]:
            with self.assertRaises(ValueError):
                check(dict(row,**delta),sample,text)


if __name__=='__main__':
    unittest.main()
