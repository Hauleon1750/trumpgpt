"""Read one official directory on demand. Never follow a post, scrape text or approve a record."""
import argparse
import json
import re
import time
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1] / 'review/candidates'
WH = 'https://www.whitehouse.gov/'
GPO = 'https://www.govinfo.gov/'
ARCHIVE = 'https://trumpwhitehouse.archives.gov/'
INDEX = WH + 'sitemap_index.xml'
RSS = GPO + 'rss/dcpd.xml'
NS = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
CHANNELS = {'whitehouse': 'post', 'videos': 'past_event', 'govinfo': None, 'nara': None}
LIMIT = 1_048_576


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class RestrictedPage(ValueError):
    """An XML directory was replaced by a possible login page or challenge."""


def fetch(url):
    # Only constants and constrained sitemap numbers/months from discover() are used.
    request = Request(url, headers={'User-Agent': 'TrumpGPT-Directory/1.5', 'Accept': 'application/xml, text/xml, application/rss+xml'})
    with build_opener(NoRedirect).open(request, timeout=18) as response:
        if response.headers.get_content_type() in ('text/html', 'application/xhtml+xml'):
            raise RestrictedPage()
        if response.status != 200 or response.geturl() != url or response.headers.get_content_type() not in (
                'text/xml', 'application/xml', 'application/rss+xml'):
            raise ValueError('Expected the original public XML directory')
        return response.read(LIMIT+1)


def xml(raw):
    if not raw or len(raw) > LIMIT:
        raise ValueError('Empty or oversized XML')
    data = raw.decode('utf-8-sig')
    if '\0' in data or re.search(r'<!(?:DOCTYPE|ENTITY)\b', data, re.I):
        if re.search(r'<!doctype\s+html\b',data,re.I):
            raise RestrictedPage()
        raise ValueError('Only plain directory XML is supported')
    if re.match(r'\s*<html\b',data,re.I):
        raise RestrictedPage()
    # No stylesheets, HTML, XInclude, DTDs, scripts, enclosure or description URLs.
    return ET.fromstring(data)


def label(value):
    value = ' '.join(value.split())
    if not 1 <= len(value) <= 360 or re.search(r'[<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]', value):
        raise ValueError('Invalid title')
    return value


def stamp(dt):
    if dt.tzinfo is None:
        raise ValueError('Missing time zone')
    return dt.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def rss_items(tree):
    if tree.tag != 'rss' or tree.findtext('channel/link') != GPO+'app/collection/cpd':
        raise ValueError('Wrong feed')
    for item in tree.findall('channel/item'):
        code = item.findtext('guid', '')
        if not re.fullmatch(r'DCPD-20[0-9]{7}', code):
            continue  # ancillary lists have different IDs
        if item.findtext('link') != GPO+'app/details/'+code:
            raise ValueError('Mismatched package')
        # Require the matching GPO text link without navigating or rendering description HTML.
        source = GPO+'content/pkg/'+code+'/html/'+code+'.htm'
        if 'href="'+source+'"' not in item.findtext('description',''):
            continue
        title = label(item.findtext('title','').removeprefix(code+' - '))
        when = parsedate_to_datetime(item.findtext('pubDate', ''))
        yield dict(title=title, source=source, stamp=stamp(when))


def sitemap_items(channel, tree):
    if tree.tag != NS+'urlset':
        raise ValueError('Wrong sitemap')
    root = ARCHIVE if channel == 'nara' else WH
    path = {'whitehouse': r'(?:remarks|briefings-statements|fact-sheets|presidential-actions)/20[0-9]{2}/(?:0[1-9]|1[0-2])/',
            'videos': 'videos/', 'nara': 'briefings-statements/'}[channel]
    for row in tree.findall(NS+'url'):
        source = row.findtext(NS+'loc','')
        match = re.fullmatch(re.escape(root)+path+r'([a-z0-9][a-z0-9-]{0,319})/', source)
        if not match:
            continue
        lastmod = row.findtext(NS+'lastmod','')
        if not lastmod:
            continue
        title = label(match[1].replace('-',' '))
        yield dict(title=title[0].upper()+title[1:], source=source,
                   stamp=stamp(datetime.fromisoformat(lastmod.replace('Z','+00:00'))))


def discover(channel, month=None, limit=12, read=fetch):
    if channel not in CHANNELS or not 1 <= limit <= 25:
        raise ValueError('Unknown channel or limit')
    if channel == 'govinfo':
        items = rss_items(xml(read(RSS)))
    elif channel == 'nara':
        if not month or not re.fullmatch(r'20[0-9]{2}-(?:0[1-9]|1[0-2])', month) or not '2017-01' <= month <= '2021-01':
            raise ValueError('Use --month YYYY-MM from 2017-01 to 2021-01')
        path = ARCHIVE+'sitemap/sitemap-pt-briefing-statement-'+month+'.xml'
        items = sitemap_items(channel, xml(read(path)))
    else:
        index = xml(read(INDEX))
        if index.tag != NS+'sitemapindex':
            raise ValueError('Wrong index')
        base = WH+CHANNELS[channel]+'-sitemap'
        numbers = []
        for loc in index.findall(NS+'sitemap/'+NS+'loc'):
            match = re.fullmatch(re.escape(base)+r'([2-9]|[1-9][0-9]{1,2})?\.xml', loc.text or '')
            if match:
                numbers.append(int(match[1] or 1))
        if not numbers:
            raise ValueError('No matching public sitemap')
        number = max(numbers)
        path = base+('' if number == 1 else str(number))+'.xml'
        items = sitemap_items(channel, xml(read(path)))
    now = stamp(datetime.now(timezone.utc))
    by_link = {}
    for item in sorted(items, key=lambda x:x['stamp'], reverse=True):
        if item['stamp'] <= now:
            by_link.setdefault(item['source'], item)
    if not by_link:
        raise ValueError('No dated links in the expected format')
    return {'format':'trumpgpt-directory', 'version':1, 'channel':channel,
            'retrieved':now, 'items':list(by_link.values())[:limit]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('channel', choices=CHANNELS)
    parser.add_argument('--month', help='NARA month, YYYY-MM')
    parser.add_argument('--limit', type=int, default=12, help='1 to 25 links')
    args = parser.parse_args()
    if (args.channel == 'nara') != bool(args.month):
        parser.error('Only NARA requires --month YYYY-MM')
    ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
    group = 'whitehouse' if args.channel=='videos' else args.channel
    paused = ROOT/('.paused-'+group)
    last = ROOT/('.last-'+group)
    if paused.exists():
        parser.error('Source paused after a restriction. Use manual links. See review/official-sources.md.')
    gap = {'nara':10, 'govinfo':900, 'whitehouse':0}[group]
    if last.exists() and time.time()-last.stat().st_mtime < gap:
        parser.error('Please respect the directory interval. Use your previous file or return later.')
    try:
        last.touch()
        data = discover(args.channel, args.month, args.limit)
        dest = ROOT/('trumpgpt-directory-'+args.channel+'-'+str(time.time_ns())+'.json')
        with dest.open('x',encoding='utf-8') as out:
            json.dump(data,out,ensure_ascii=False,indent=2)
        print(len(data['items']),'unverified links, saved locally:',dest)
    except RestrictedPage:
        paused.touch()
        parser.error('Unexpected HTML page. Stopped without retry. Use manual links.')
    except HTTPError as err:
        if err.code in (401,403,429,451) or 300 <= err.code < 400:
            paused.touch()
        parser.error('HTTP '+str(err.code)+'. Stopped without retry. Use manual links.')
    except (ValueError, OSError, ET.ParseError, OverflowError) as err:
        parser.error('Directory unavailable or invalid ('+type(err).__name__+'). No automatic retry. Use manual links.')


if __name__ == '__main__':
    main()
