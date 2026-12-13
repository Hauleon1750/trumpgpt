"""Offline tests: no live HTTP, cookies, login or social requests."""
import contextlib
import io
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import discover as d

CODE='DCPD-202500123'
TEXT=d.GPO+'content/pkg/'+CODE+'/html/'+CODE+'.htm'
RSS=f"""<rss><channel><link>{d.GPO}app/collection/cpd</link>
<item><guid>{CODE}</guid><title>{CODE} - Test</title><link>{d.GPO}app/details/{CODE}</link>
<description><![CDATA[<a href="{TEXT}">TEXT</a><a href="https://example.invalid/">Other</a>]]></description>
<pubDate>Sun, 04 May 2025 12:00:00 -0400</pubDate></item></channel></rss>"""
NS=d.NS[1:-1]


def urlset(*urls):
    nodes=''.join(f'<url><loc>{url}</loc><lastmod>2021-01-05T08:01:02Z</lastmod></url>' for url in urls)
    return f'<urlset xmlns="{NS}">{nodes}</urlset>'.encode()


class DirectoryTest(unittest.TestCase):
    def test_rss_only_matching_text_and_public_metadata(self):
        result=d.discover('govinfo',read={d.RSS:RSS.encode()}.__getitem__)
        self.assertEqual(result['items'],[dict(title='Test',source=TEXT,stamp='2025-05-04T16:00:00Z')])
        for invalid in [RSS.replace(TEXT,'javascript:fake'), RSS.replace('/details/', '/other/'),
                        RSS.replace('Test','&lt;iframe&gt;'), RSS.replace('2025 12','2099 12')]:
            with self.assertRaises(ValueError):
                d.discover('govinfo',read=lambda url:invalid.encode())

    def test_fixed_sitemaps_no_dynamic_targets(self):
        for channel,folder in [('videos','videos/'),('whitehouse','briefings-statements/2025/03/')]:
            base=d.WH+d.CHANNELS[channel]+'-sitemap'
            index=f'''<sitemapindex xmlns="{NS}"><sitemap><loc>{base}.xml</loc></sitemap>
            <sitemap><loc>{base}3.xml</loc></sitemap><sitemap><loc>{base}99.xml?file=x</loc></sitemap>
            <sitemap><loc>https://example.invalid/</loc></sitemap></sitemapindex>'''.encode()
            uri=d.WH+folder+'test-here/'
            files={d.INDEX:index,base+'3.xml':urlset(uri,uri,uri+'?token=bad',uri.replace('gov','gov.evil'))}
            found=d.discover(channel,read=files.__getitem__)
            self.assertEqual(found['items'],[dict(source=uri,title='Test here',stamp='2021-01-05T08:01:02Z')])

    def test_nara_limits_and_xml(self):
        path=d.ARCHIVE+'sitemap/sitemap-pt-briefing-statement-2020-12.xml'
        uri=d.ARCHIVE+'briefings-statements/example/'
        self.assertEqual(d.discover('nara','2020-12',read={path:urlset(uri)}.__getitem__)['items'][0]['source'],uri)
        for month in ['2021-02','../','2019-13',None]:
            with self.assertRaises(ValueError):
                d.discover('nara',month,read=self.fail)
        for data in [b'<!DOCTYPE a><a/>',b'<!ENTITY x>',b'0'*(d.LIMIT+1),b'\0xml']:
            with self.assertRaises(ValueError):
                d.xml(data)

    def test_429_pauses_channel_across_invocations(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(d,'ROOT',Path(tmp)), \
             patch.object(sys,'argv',['discover.py','videos']), contextlib.redirect_stderr(io.StringIO()), \
             patch.object(d,'discover',side_effect=HTTPError(d.INDEX,429,'',None,None)) as request:
            for channel in ['videos','whitehouse']:
                sys.argv[1]=channel
                with self.assertRaises(SystemExit):
                    d.main()
            self.assertEqual(request.call_count,1)
            self.assertTrue((Path(tmp)/'.paused-whitehouse').exists())
            self.assertFalse(list(Path(tmp).glob('*.json')))

    def test_login_page_never_read_as_a_feed(self):
        for content in [b'<!DOCTYPE html><html>Sign in</html>',b'<html></html>']:
            with self.assertRaises(d.RestrictedPage):
                d.discover('govinfo',read=lambda _:content)


if __name__=='__main__':
    unittest.main()
