#!/usr/bin/env python3
"""Refresh every existing series, independently of movie discovery and API keys."""
import argparse
import concurrent.futures
import copy
import datetime as dt
import http.client
import json
import os
from pathlib import Path
import re
import threading
import time
from zoneinfo import ZoneInfo

import auto_catalog as catalog
import build_catalog as build
import series_files

ROOT = Path(__file__).resolve().parents[1]


def release_date(value):
    try:
        return dt.date.fromisoformat(str(value or '')[:10])
    except ValueError:
        return None


class EpisodeFeed:
    def __init__(self, fetch=catalog.get_json, pause=time.sleep):
        self.fetch = fetch
        self.pause = pause
        self.lock = threading.Lock()
        self.next_request = 0.0

    def tvmaze(self, path):
        with self.lock:
            self.pause(max(0, self.next_request - time.monotonic()))
            self.next_request = time.monotonic() + 0.6
        return self.fetch('https://api.tvmaze.com' + path)

    def episodes(self, card, override):
        feeds = override.get('episodeFeeds')
        if feeds is None:
            try:
                show = self.tvmaze('/lookup/shows?imdb=' + card['id'])
            except catalog.Unavailable:
                response = self.fetch('https://v3-cinemeta.strem.io/meta/series/' + card['id'] + '.json')
                meta = response.get('meta', {}) if isinstance(response, dict) else {}
                if not isinstance(meta, dict) or meta.get('id') != card['id'] or meta.get('type') != 'series':
                    raise catalog.Rejected('Episode identity mismatch')
                return [dict(e, released=e.get('released', e.get('firstAired', '')),
                             title=e.get('name', e.get('title', '')),
                             source='https://v3-cinemeta.strem.io/meta/series/' + card['id'] + '.json')
                        for e in meta.get('videos', []) if isinstance(e, dict)]
            if not isinstance(show, dict) or not isinstance(show.get('externals'), dict) or show['externals'].get('imdb') != card['id']:
                raise catalog.Rejected('Episode identity mismatch')
            feeds = [{'tvmazeId': show['id']}]
        if not isinstance(feeds, list) or not 1 <= len(feeds) <= 10:
            raise catalog.Rejected('Invalid episode feeds')
        output = []
        for feed in feeds:
            show_id = feed['tvmazeId']
            if type(show_id) is not int or not 1 <= show_id <= 10**9:
                raise catalog.Rejected('Invalid episode feed')
            episodes = self.tvmaze(f'/shows/{show_id}/episodes')
            if not isinstance(episodes, list) or len(episodes) > 3000:
                raise catalog.Rejected('Invalid episode list')
            for episode in episodes:
                if not isinstance(episode, dict):
                    continue
                season = episode.get('season')
                if 'seasonMap' in feed:
                    season = feed['seasonMap'].get(str(season))
                if type(season) is not int or season < feed.get('minSeason', 1):
                    continue
                output.append({'season': season, 'episode': episode.get('number'),
                               'title': episode.get('name', ''), 'released': episode.get('airdate', ''),
                               'airstamp': episode.get('airstamp'),
                               'source': f'https://api.tvmaze.com/shows/{show_id}/episodes'})
        return output


MOSCOW = ZoneInfo('Europe/Moscow')


def schedule(incoming):
    if len(incoming) > 3000:
        raise catalog.Rejected('Too many episodes')
    result = {}
    for e in incoming:
        season, number = e.get('season'), e.get('episode')
        if type(season) is not int or type(number) is not int or not 1 <= season <= 999 or not 1 <= number <= 9999:
            continue
        date = release_date(e.get('released'))
        if not date:
            continue
        value = date.isoformat()
        if e.get('airstamp'):
            try:
                at = dt.datetime.fromisoformat(e['airstamp'].replace('Z', '+00:00'))
                if at.tzinfo is None:
                    continue
                value = at.astimezone(MOSCOW).isoformat(timespec='seconds')
            except (TypeError, ValueError, AttributeError):
                continue
        result[season, number] = dict(e, released=value)
    return result


def available(value, now):
    if not release_date(value):
        return False
    if 'T' in value:
        try:
            at = dt.datetime.fromisoformat(value.replace('Z', '+00:00'))
            return at.tzinfo is not None and at <= now
        except ValueError:
            return False
    return release_date(value) <= now.astimezone(MOSCOW).date()


def new_episode(card, e, date):
    season, number = e['season'], e['episode']
    title = str(e.get('title') or '')[:240]
    return {'id': f'{card["id"]}:{season}:{number}', 'season': season, 'episode': number,
            'title': title if re.search('[А-Яа-яЁё]', title) else f'Серия {number}',
            'description': '', 'released': date, 'source': e.get('source', '')}


def merge_episodes(old, incoming, now):
    videos = {(e['season'], e['episode']): copy.deepcopy(e) for e in old['videos']}
    for key, e in schedule(incoming).items():
        value = e['released']
        aired = available(value, now)
        if key not in videos:
            if aired:
                videos[key] = new_episode(old, e, value[:10])
            continue
        video = videos[key]
        previous = video.get('released')
        # A verified early copy has its own availability date. Never postpone it.
        if 'firstAired' in video:
            if not video['firstAired']:
                video['firstAired'] = value
            continue
        # Some feeds use January 1 for an unknown day. Do not retain that
        # placeholder when an exact broadcast time is now known.
        placeholder = str(previous)[:10].endswith('-01-01') and e.get('airstamp') and not aired
        later_today = not aired and release_date(previous) == now.astimezone(MOSCOW).date()
        if not available(previous, now) or placeholder or later_today:
            video['released'] = value[:10] if aired else value
    return [videos[key] for key in sorted(videos)]


def info_hash(row):
    match = re.search(r'(?i)btih:([a-f0-9]{40})(?:&|$)', row.get('magnet', ''))
    return match[1].lower() if match else ''


def covers(source, number):
    if source.get('episode'):
        return source['episode'] == number
    return source.get('episodeFrom', 1) <= number <= source.get('episodeTo', 9999)


def scoped(source, numbers):
    """Split sparse lists so missing episodes never acquire links through a range."""
    if source.get('episode'):
        return [source] if source['episode'] in numbers else []
    result = []
    for n in sorted(numbers):
        if result and result[-1]['episodeTo'] + 1 == n:
            result[-1]['episodeTo'] = n
        else:
            result.append(dict(source, episodeFrom=n, episodeTo=n))
    return result


class Inspections:
    """Bound remote lookups across the entire scheduled run, including outages."""
    def __init__(self, fetch=None, limit=60):
        self.fetch = fetch or series_files.fetch
        self.limit = limit
        self.cache = {}
        self.failed = 0

    def inspect(self, digest, season):
        if digest not in self.cache:
            if len(self.cache) >= self.limit:
                return None
            try:
                files = self.fetch(digest)
                self.cache[digest] = series_files.episode_numbers(files)
            except (OSError, ValueError, http.client.HTTPException):
                self.failed += 1
                self.cache[digest] = None
        numbers = self.cache[digest]
        if not numbers:
            return None
        return numbers.get(season, set())


def refresh(card, incoming, rows, now, inspections=None):
    fresh = copy.deepcopy(card)
    merged = merge_episodes(card, incoming, now)
    videos = {(v['season'], v['episode']): v for v in merged}
    planned = schedule(incoming)
    known = {}
    aired = {}
    unlocked = set()
    for season, n in videos.keys() | planned.keys():
        known.setdefault(season, set()).add(n)
        video = videos.get((season, n), {})
        if available(video.get('released'), now):
            unlocked.add((season, n))
            if 'firstAired' not in video or available(video['firstAired'], now):
                aired.setdefault(season, set()).add(n)
    meta = {'name': card.get('originalName', card['name']), 'releaseInfo': card.get('year', '')}
    lengths = build.season_lengths(merged)
    previous = build.repair_pack_scopes(card['sources'], lengths)
    cached = {(info_hash(s), build.source_scope_key(s)): s for s in previous}
    seeds = {}
    for row in rows:
        digest = info_hash(row)
        seeds[digest] = max(seeds.get(digest, 0), row.get('seeds', 0))

    # Never infer a new season from a torrent title. Verify ahead-of-schedule
    # claims against numbered files for episodes in the catalogue or episode feed.
    starts = [int(str(v['released'])[:4]) for v in merged if release_date(v.get('released'))]
    if str(card.get('year', '')).isdigit():
        starts.append(int(card['year']))
    candidates = []
    for source in build.variants(card, meta, rows, lengths, per_scope=5):
        season = source['season']
        if season not in known:
            continue
        year = re.search(r'(?<!\d)((?:19|20)\d{2})(?!\d)', source['title'])
        if year and starts and int(year[1]) < min(starts):
            continue
        candidates.append(source)

    # The [+N] feed is a backup for individual gaps, not another full set of
    # low-seed releases for every older episode. Never stretch it to 1..N.
    found_ids = {(s['season'], info_hash(s)) for s in candidates}
    primary = [s for s in candidates if s.get('source') != 'JacRed · ultradox']
    primary.extend(s for s in previous if s.get('source') != 'JacRed · ultradox'
                   and (s['season'], info_hash(s)) not in found_ids)
    candidates = [s for s in candidates if s.get('source') != 'JacRed · ultradox'
                  or (s.get('episodeTo') in known[s['season']]
                      and not any(p['season'] == s['season'] and covers(p, s['episodeTo']) for p in primary))]

    def rank(s):
        count = seeds.get(info_hash(s), 0)
        return (count < 3, {'1080p': 0, '4K': 1, '720p': 2}.get(s['quality'], 3), -count)

    inspected = {}
    early = set()
    for source in sorted(candidates, key=rank):
        season, digest = source['season'], info_hash(source)
        pending = known[season] - aired.get(season, set())
        if not inspections or not any(covers(source, n) for n in pending):
            continue
        numbers = inspections.inspect(digest, season)
        if numbers is None:
            continue
        found = {n for n in numbers & known[season] if covers(source, n)}
        inspected[season, digest] = found
        early.update((season, n) for n in found & pending)

    opened = early - unlocked
    for key in opened:
        date = now.astimezone(MOSCOW).date().isoformat()
        if key not in videos:
            videos[key] = new_episode(card, planned[key], date)
        v = videos[key]
        v['firstAired'] = planned.get(key, v).get('released') or ''
        v['released'] = date

    def constrain(source):
        season, digest = source['season'], info_hash(source)
        present = inspected.get((season, digest))
        if present is not None:
            return scoped(source, present)
        # A previous explicit range for the very same immutable torrent remains
        # usable during an outage, even if its display title has changed.
        retained = [s for s in previous if s['season'] == season and info_hash(s) == digest
                    and (s.get('episode') or s.get('episodeTo'))]
        if retained and any(s == season and n not in aired.get(s, set()) for s, n in unlocked):
            return retained
        allowed = aired.get(season, set())
        if not allowed:
            return []
        numbers = {n for n in known[season] if covers(source, n)}
        end = source.get('episode') or source.get('episodeTo', 0)
        if (numbers and numbers <= allowed and end <= max(allowed)
                and (not end or source.get('episode') or len(numbers) == end - source['episodeFrom'] + 1)):
            return [source]
        return scoped(source, numbers & allowed)

    sources = []
    buckets = {}
    # Rank within each season, retaining alternatives in each quality and scope.
    for source in sorted(candidates, key=lambda s: (s['season'], rank(s))):
        for part in constrain(source):
            scope = build.source_scope_key(part)
            hashes = buckets.setdefault(scope, set())
            digest = info_hash(part)
            if len(hashes) >= 2 or digest in hashes:
                continue
            hashes.add(digest)
            sources.append(cached.get((digest, scope), part))

    # Do not let an old, unbounded pack reappear for an early episode.
    current = {(s['season'], info_hash(s)) for s in sources}
    # Retain up to two fallbacks per refreshed scope if a tracker disappears.
    # Do not let rolling updates grow the card without bounds.
    for old in previous:
        season = old['season']
        if (season, info_hash(old)) in current:
            continue
        restrict = (season, info_hash(old)) in inspected or any(s == season for s, _ in opened)
        keep = constrain(old) if restrict else [old]
        for part in keep:
            scope = build.source_scope_key(part)
            if scope in buckets:
                if info_hash(part) in buckets[scope] or len(buckets[scope]) >= 4:
                    continue
                buckets[scope].add(info_hash(part))
            sources.append(part)
    if len(sources) > 500:
        raise catalog.Rejected('Too many series variants')
    fresh['sources'] = sources
    fresh['videos'] = [videos[k] for k in sorted(videos)]
    fresh['seasons'] = [{'number': s, 'name': f'Сезон {s}'} for s in sorted({v['season'] for v in fresh['videos']})]
    if catalog.same_payload(card, fresh):
        return card
    stamp = now.isoformat(timespec='seconds').replace('+00:00', 'Z')
    fresh['updatedAt'] = stamp
    if fresh['sources'] != card['sources']:
        fresh['sourcesUpdatedAt'] = stamp
    return fresh


def run(root, provider=None, feed=None, now=None, inspections=None):
    inspections = inspections or Inspections()
    provider = provider or catalog.PublicSources()
    feed = feed or EpisodeFeed()
    now = now or dt.datetime.now(dt.timezone.utc)
    directory = root / 'catalog/v1'
    build.check(directory)
    index = json.loads((directory / 'index.json').read_text())
    cards = [json.loads((directory / row['card']).read_text()) for row in index['items']]
    path = root / 'catalog/curated/details.json'
    overrides = json.loads(path.read_text()) if path.exists() else {}
    before = copy.deepcopy(overrides)
    report = {'checked': 0, 'refreshed': [], 'warnings': []}
    selected = [(position, card) for position, card in enumerate(cards) if card['type'] == 'series']

    def collect(pair):
        _, card = pair
        warnings = []
        override = copy.deepcopy(before.get(card['id'], {}))
        try:
            incoming = feed.episodes(card, override)
        except (catalog.Unavailable, catalog.Rejected, KeyError, TypeError, ValueError):
            incoming = []
            warnings.append('Episode feed unavailable: ' + card['id'])
        try:
            rows = provider.torrents(card, card)
        except catalog.Unavailable:
            rows = []
            warnings.append('Torrent feed unavailable: ' + card['id'])
        return incoming, rows, warnings

    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        for (position, card), (incoming, rows, warnings) in zip(selected, pool.map(collect, selected)):
            report['checked'] += 1
            report['warnings'].extend(warnings)
            try:
                fresh = refresh(card, incoming, rows, now, inspections)
                catalog.validate_one(fresh, index)
                if fresh is not card:
                    cards[position] = fresh
                    if 'videos' in overrides.get(card['id'], {}):
                        overrides[card['id']]['videos'] = fresh['videos']
                    previous = {(e['season'], e['episode']): e for e in card['videos']}
                    opened = [e for e in fresh['videos'] if available(e.get('released'), now)
                              and not available(previous.get((e['season'], e['episode']), {}).get('released'), now)]
                    report['refreshed'].append({'id': card['id'], 'name': card['name'],
                                                'newEpisodes': len(fresh['videos']) - len(card['videos']),
                                                'available': [f"S{e['season']:02}E{e['episode']:02}" for e in opened],
                                                'early': sum('firstAired' in e for e in opened)})
                print('Checked: ' + card['name'], flush=True)
            except (catalog.Rejected, KeyError, TypeError, ValueError, AssertionError):
                report['warnings'].append('Invalid refresh skipped: ' + card['id'])
    stamp = now.isoformat(timespec='seconds').replace('+00:00', 'Z')
    report['fileChecks'] = len(inspections.cache)
    report['fileChecksFailed'] = inspections.failed
    report['changed'] = catalog.publish_cards(directory, index, cards, stamp)
    if overrides != before:
        path.write_bytes(build.encoded(overrides))
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=ROOT)
    args = parser.parse_args()
    report = run(args.root)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as stream:
            stream.write(f"# Обновление серий\n\nПроверено сериалов и шоу: {report['checked']}. Обновлено: {len(report['refreshed'])}.\n")
            stream.write(f"Списков файлов проверено: {report['fileChecks'] - report['fileChecksFailed']}. Недоступно: {report['fileChecksFailed']}.\n")
            for item in report['refreshed']:
                if item['available']:
                    stream.write(f"\n- {item['name']} — {', '.join(item['available'])} (досрочно {item['early']})")
            if report['warnings']:
                stream.write('\n\nЧасть источников недоступна; сохранённые серии и ссылки оставлены.\n')
    if report['checked'] and len(report['warnings']) == report['checked'] * 2:
        raise SystemExit('All series providers unavailable; previous catalog retained')


if __name__ == '__main__':
    main()
