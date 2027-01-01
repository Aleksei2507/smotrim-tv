import datetime as dt
import hashlib
import unittest

import auto_catalog as auto
import build_catalog as build
import refresh_series_catalog as series
import series_files
from test_auto_catalog import card, torrent
from test_series_catalog import NOW, episode


def pack(title='Сезон: 1 / Серии: 1-3 из 3', suffix='b', **kwargs):
    return {**torrent('series', suffix), 'title': 'Тестовый фильм / ' + title + ' RUS', **kwargs}


def files(*numbers):
    return [(f'Test.S01.E{n:02}.mkv', 300_000_000) for n in numbers]


def checks(*numbers):
    return series.Inspections(lambda _: files(*numbers))


class AvailabilityTests(unittest.TestCase):
    def setUp(self):
        self.old = card(kind='series')
        self.old['videos'] = [episode(n, released='2026-12-01', description='', id=f"tt1111111:1:{n}")
                              for n in range(1, 4)]
        self.old['sources'] = []
        self.feed = [episode(1), episode(2, released='2026-11-15'), episode(3, released='2026-11-22')]

    def test_correct_date_use_aired_part_only_when_tracker_unavailable(self):
        def offline(_):
            raise TimeoutError
        inspector = series.Inspections(offline)
        c = series.refresh(self.old, self.feed, [pack()], NOW, inspector)
        self.assertEqual(inspector.failed, 1)
        self.assertEqual([x['released'] for x in c['videos']], ['2026-11-11', '2026-11-15', '2026-11-22'])
        self.assertEqual(build.source_scope_key(c['sources'][0]), (1, '1080p', 1, 1))
        self.assertFalse(any(series.covers(s, 2) for s in c['sources']))

    def test_whole_season_early_then_daily_refresh_and_outage(self):
        self.old['videos'] = self.old['videos'][:1]
        rows = [pack()]
        c = series.refresh(self.old, self.feed, rows, NOW, checks(3, 1, 2))
        self.assertEqual([e['released'] for e in c['videos']], ['2026-11-11', '2026-11-12', '2026-11-12'])
        self.assertEqual(c['videos'][2]['firstAired'], '2026-11-22')
        self.assertEqual(c['sources'][0]['episodeTo'], 3)
        daily = auto.refresh_card(c, dict(c, videos=self.feed), [], {}, NOW.isoformat())
        self.assertEqual(daily['videos'], c['videos'])
        again = series.refresh(c, self.feed, rows, NOW + dt.timedelta(days=1), series.Inspections(limit=0))
        self.assertEqual(again, c)
        self.assertEqual(series.refresh(c, [], [], NOW), c)

    def test_missing_files_never_bridge_gaps_or_leak_into_other_sources(self):
        rows = [pack(), pack('S01', 'c', quality='4K')]
        check = series.Inspections(lambda d: files(1, 3) if d.startswith('b') else files(1))
        c = series.refresh(self.old, self.feed, rows, NOW, check)
        self.assertFalse(any(series.covers(s, 2) for s in c['sources']))
        self.assertEqual([s['quality'] for s in c['sources'] if series.covers(s, 3)], ['1080p'])
        self.assertEqual(c['videos'][1]['released'], '2026-11-15')
        self.assertEqual(series.refresh(c, self.feed, rows, NOW, check), c)

    def test_no_future_links_from_titles_only_or_mismatched_metadata(self):
        for rows, inspect in [([pack()], checks(4, 5)), ([pack()], checks()),
                              ([pack(suffix='c', seeds=0)], checks(1, 2, 3)),
                              ([pack('S02')], checks(1, 2, 3)),
                              ([pack(title='S01', quality='CAM')], checks(1, 2, 3))]:
            c = series.refresh(self.old, [], rows, NOW, inspect)
            self.assertEqual(c['sources'], [])
            self.assertEqual(c['videos'], self.old['videos'])

    def test_prefer_well_seeded_releases_and_keep_quality_choices(self):
        rows = [pack(suffix='c', quality='4K', seeds=12), pack(suffix='d', seeds=1),
                pack(suffix='e', seeds=20), pack(suffix='f', seeds=40),
                pack(suffix='a', quality='720p', seeds=10)]
        c = series.refresh(self.old, self.feed, rows, NOW, checks(1, 2, 3))
        self.assertEqual([series.info_hash(s)[0] for s in c['sources']], list('feca'))
        self.assertFalse(any('seeds' in s for s in c['sources']))

    def test_backup_does_not_unlock_early_from_audio_tag(self):
        row = pack('1 сезон', source='JacRed · ultradox')
        row['title'] = 'Тестовый фильм (1 сезон) [+2 серия] [Ultradox] [1080p]'
        row['magnet'] += '&dn=Test.S01.Ru.Ultradox.torrent'
        self.assertFalse(series.refresh(self.old, self.feed, [row], NOW)['sources'])
        c = series.refresh(self.old, self.feed, [row], NOW + dt.timedelta(days=5))
        self.assertEqual(build.source_scope_key(c['sources'][0]), (1, '1080p', 2, 2))
        self.assertFalse(build.variants(self.old, {}, [dict(row, magnet=row['magnet'].replace('Ru.', 'Eng.'))]))
        self.assertEqual(build.season_scope('Тест 1 сезон (1-2 из 8)')[0]['episodeTo'], 2)

    def test_same_day_waits_for_exact_airtime(self):
        self.old['videos'][0]['released'] = '2026-11-12'
        feed = [episode(1, released='2026-11-12', airstamp='2026-11-12T20:30:00Z')]
        c = series.refresh(self.old, feed, [pack()], NOW)
        self.assertFalse(c['sources'])
        self.assertTrue(series.refresh(c, feed, [pack()], NOW + dt.timedelta(minutes=35))['sources'])


class FileTests(unittest.TestCase):
    def test_only_unique_video_numbers(self):
        rows = files(1, 2, 2, 4)
        rows.extend((name, 300_000_000) for name in ('show.02x03.mp4', 'test.S01E05.mp4.exe',
                                                     'sample/test.S01E06.mkv', 'test.S01E07E08.mkv'))
        rows.append(('test.S01E09.mkv', 400))
        self.assertEqual(series_files.episode_numbers(rows), {1: {1, 4}, 2: {3}})

    def test_do_not_publish_tracker_tokens(self):
        digest = 'b' * 40
        base = 'magnet:?xt=urn:btih:' + digest
        magnet = base + '&tr=http://example.org/secret/announce&tr=https://example.org/ann?pass=secret'
        link = build.public_magnet(magnet, digest)
        self.assertNotIn('secret', link)
        self.assertIn('example.org', link)
        self.assertTrue(link.startswith(base))

    def test_metadata_must_match_magnet_and_be_bounded(self):
        info = b'd5:filesld6:lengthi99999999e4:pathl10:S01E01.mkveee4:name4:Teste'
        digest = hashlib.sha1(info, usedforsecurity=False).hexdigest()
        payload = b'd4:info' + info + b'e'
        self.assertEqual(series_files.torrent_files(payload, digest), [('Test/S01E01.mkv', 99999999)])
        for body in (payload[:-1], payload + b'junk', payload.replace(b'Test', b'Fake'),
                     b'l' * 100, b'd4:info' + info + b'4:info' + info + b'e'):
            with self.assertRaises(ValueError):
                series_files.torrent_files(body, digest)
