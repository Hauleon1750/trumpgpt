"""Recheck only the curated government documents, once per URL. Read-only; no social collection."""
import argparse
import datetime
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

RECORDS = Path(__file__).resolve().parents[1] / 'docs/data/quotes.json'
HOSTS = {'www.whitehouse.gov', 'trumpwhitehouse.archives.gov'}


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


def main():
    options = argparse.ArgumentParser(description=__doc__)
    options.add_argument('catalogue', type=Path, nargs='?', default=RECORDS)
    records = json.loads(options.parse_args().catalogue.read_text())['records']
    reviews = json.loads((RECORDS.parents[2] / 'review/sources.json').read_text())
    sources = {}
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
            with urlopen(Request(url, headers={'User-Agent': 'TrumpGPT-Archive-Review/1.3'}), timeout=25) as response:
                if response.url != url:
                    raise ValueError('Source moved; review ' + url)
                parser = SourceText()
                parser.feed(response.read().decode('utf-8'))
                sources[url] = ''.join(parser.parts)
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
