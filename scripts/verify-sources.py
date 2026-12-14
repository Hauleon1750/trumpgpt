"""Recheck only the curated government documents, once per URL. Read-only; no social collection."""
import argparse
import datetime
import json
import time
import hashlib
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, HTTPRedirectHandler, build_opener

RECORDS = Path(__file__).resolve().parents[1] / 'docs/data/quotes.json'
HOSTS = {'www.whitehouse.gov', 'trumpwhitehouse.archives.gov', 'www.govinfo.gov'}
GPO_RIGHTS = 'https://www.govinfo.gov/about/policies#copyright'


class SourceText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip = False

    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style'):
            self.skip = True
        if tag in ('p', 'li', 'br', 'time', 'h1', 'h2', 'div'):
            self.parts.append('\n')

    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self.skip = False
        if tag in ('p', 'li', 'div'):
            self.parts.append('\n')

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


def norm(text):
    return re.sub(r'\s+', ' ', text).strip()


def extract_text(stream):
    raw = stream.read(4_194_305)
    if len(raw) > 4_194_304:
        raise ValueError('Review oversized document manually')
    parser = SourceText()
    parser.feed(raw.decode('utf-8'))
    parser.close()
    return ''.join(parser.parts)


def dcpd_anchor(row, text, turn, paragraph):
    # Number paragraphs from one after the title, administration, heading and event date.
    # The digest pins the entire normalized transcript, including intervening turns and notes.
    lines = [norm(x) for x in text.splitlines() if x.strip()]
    name = row['id']
    match = re.fullmatch(r'https://www\.govinfo\.gov/content/pkg/(DCPD-(20\d\d)\d{5})/html/\1\.htm', row['source'])
    if not match or len(lines) < 6 or row['kind'] != 'speech' or row['speaker'] != 'Donald J. Trump' or \
            row['platform'] != 'GovInfo (GPO)' or row['publisher'] != 'Office of the Federal Register (NARA)':
        raise ValueError('Wrong GovInfo source or role: '+name)
    package = match[1].replace('-','')
    date = datetime.date.fromisoformat(row['date'])
    if (lines[:4] != [package, f'Administration of Donald J. Trump, {date.year}', row['document']['en'],
                      f'{date:%B} {date.day}, {date.year}'] or match[2] != str(date.year)
            or lines[-1] != 'DCPD Number: '+package+'.'
            or 'not available for verification' in norm(text).lower()
            or not any(line.startswith('NOTE: The President spoke') for line in lines)):
        raise ValueError('Check DCPD identity, date or qualification: '+name)
    body = lines[4:]
    end = next(i for i,x in enumerate(body) if x.startswith('NOTE:'))
    if type(turn) is not int or type(paragraph) is not int or not 1 <= turn <= paragraph <= end or \
            not body[turn-1].startswith('The President. '):
        raise ValueError('Check DCPD speaker anchor: '+name)
    marker = re.compile(
        r'(?:^|\s|—)(?:The President|Q|(?:The )?Vice President|The First Lady|Child|Audience members?)\.(?=\s|$)'
        r'|^(?:Mr|Mrs|Ms|Dr|Sen|Rep)\. |^(?:Secretary|Commissioner|Administrator|Governor|Director) [^\.]{1,80}\. ')
    passage = body[turn-1:paragraph]
    passage[0] = passage[0].removeprefix('The President. ')
    if any(marker.search(line) for line in passage):
        raise ValueError('Intervening DCPD speaker: '+name)
    excerpt = row['english']
    if body[paragraph-1].count(excerpt) != 1 or sum(line.count(excerpt) for line in body[:end]) != 1:
        raise ValueError('Not one exact uninterrupted DCPD excerpt: '+name)
    fields = [excerpt,row['translation'],row['document']['en'],row['document']['zh'],
              row['context']['en'],row['context']['zh']]
    if 'locator' in row:
        fields.append(row['locator'])
    if not all(isinstance(value,str) and value.strip() for value in fields):
        raise ValueError('Missing bilingual text or locator: '+name)
    digest = hashlib.sha256(json.dumps(fields,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
    return {'textSha256':hashlib.sha256('\n'.join(lines).encode()).hexdigest(),
            'excerpts':{name:{'turn':turn,'paragraph':paragraph,'sha256':digest}}}


def dcpd(row, review, text):
    name = row['id']
    if review['rights'] != GPO_RIGHTS:
        raise ValueError('Check GPO reuse conditions: '+name)
    anchor = review['excerpts'][name]
    computed = dcpd_anchor(row, text, anchor['turn'], anchor['paragraph'])
    if computed['textSha256'] != review['textSha256']:
        raise ValueError('Official transcript changed. Recheck all speakers and context: '+name)
    if computed['excerpts'][name]['sha256'] != anchor['sha256']:
        raise ValueError('Recheck wording or translation: '+name)


def local_anchor(records, name, html, turn, paragraph):
    # A human selects one ID and two paragraph numbers. Never trust a downloaded approval
    # flag, fetch an input URL, copy notes or alter the official ledger here.
    if len(name) > 100 or not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)+',name):
        raise ValueError('Use a valid candidate ID')
    rows = [row for row in records if row.get('id') == name]
    if len(rows) != 1:
        raise ValueError('Select exactly one candidate with this ID')
    with Path(html).open('rb') as src:
        return dcpd_anchor(rows[0], extract_text(src), int(turn), int(paragraph))


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def main():
    options = argparse.ArgumentParser(description=__doc__)
    options.add_argument('catalogue', type=Path, nargs='?', default=RECORDS)
    options.add_argument('--anchor', nargs=4, metavar=('ID','LOCAL_HTML','TURN','PARAGRAPH'),
                         help='Local DCPD digest suggestion only. No requests, approval or writes.')
    args = options.parse_args()
    records = json.loads(args.catalogue.read_text(encoding='utf-8'))['records']
    if args.anchor:
        try:
            print(json.dumps(local_anchor(records, *args.anchor),indent=2))
        except (ValueError, KeyError, AttributeError, TypeError, OSError) as err:
            options.error('Cannot prepare anchor. Check the local file, ID and paragraphs. '+type(err).__name__)
        return
    reviews = json.loads((RECORDS.parents[2] / 'review/sources.json').read_text())
    sources = {}
    last_archive = None
    client = build_opener(NoRedirect)
    for row in records:
        if row['verification']['status'] != 'verified':
            raise ValueError('Unreviewed item: ' + row['id'])
        url = row['source']
        review = reviews[url]
        if any(row[k] != review[k] for k in ('speaker','kind','date','publisher','platform')):
            raise ValueError('Attribution changed: ' + row['id'])
        parsed = urlsplit(url)
        if parsed.scheme != 'https' or parsed.netloc not in HOSTS:
            raise ValueError('Unreviewed source domain')
        if url not in sources:
            archive = parsed.netloc == 'trumpwhitehouse.archives.gov'
            if archive and last_archive is not None:
                time.sleep(max(0, 10-(time.monotonic()-last_archive)))
            with client.open(Request(url, headers={'User-Agent': 'TrumpGPT-Archive-Review/1.5'}), timeout=25) as response:
                if response.status != 200 or response.url != url or response.headers.get_content_type() != 'text/html':
                    raise ValueError('Unexpected source response for ' + url)
                sources[url] = extract_text(response)
            if archive:
                last_archive = time.monotonic()
        if parsed.netloc == 'www.govinfo.gov':
            dcpd(row,review,sources[url])
            print('OK', row['id'])
            continue
        original = norm(sources[url])
        date = datetime.date.fromisoformat(row['date'])
        markers = [norm(row['english']), f'{date:%B} {date.day}, {date.year}']
        if row['kind'] == 'speech':
            # A presidential label somewhere on a joint transcript is insufficient.
            allowed = {'Donald J. Trump': {'THE PRESIDENT', 'PRESIDENT TRUMP'},
                       'Mike Pence': {'THE VICE PRESIDENT'}}
            turn = None
            matches = []
            for line in sources[url].splitlines():
                line = norm(line)
                label = re.match(r"^([A-Z][A-Z. ’'-]{1,55}):|^(Q)\s", line)
                if label:
                    turn = label[1] or label[2]
                if norm(row['english']) in line:
                    matches.append(turn)
            if len(matches) != 1 or matches[0] not in allowed[row['speaker']]:
                raise ValueError(f"Check speaker turn for {row['id']}: {matches}")
        elif row['kind'] == 'prepared':
            markers.append('AS PREPARED FOR DELIVERY')
        else:
            markers.append('Fact Sheet:')
        if not all(marker in original for marker in markers):
            raise ValueError('Source wording, date or attribution needs review: ' + row['id'])
        print('OK', row['id'])
    print(f'{len(records)} excerpts located in {len(sources)} source documents.')


if __name__ == '__main__':
    main()
