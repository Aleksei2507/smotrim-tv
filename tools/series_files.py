"""Read bounded public torrent metadata. No peer connections or media downloads."""
from collections import Counter
import hashlib
import re
import urllib.request

import auto_catalog as catalog

MAX_SIZE = 3 * 1024 * 1024
VIDEO = re.compile(r'\.(?:mkv|mp4|avi|m4v|ts|mov|webm)$', re.I)
NUMBER = re.compile(r'(?<![a-z0-9])(?:s(\d{1,2})[ ._-]*e|(\d{1,2})[xх])(\d{1,3})(?!\d)', re.I)
EXTRA = re.compile(r'(?:^|[\W_])(?:sample|trailer|bonus|extras?|promo|teaser|preview|трейлер|сэмпл|анонс)(?:$|[\W_])', re.I)


def torrent_files(payload, digest):
    """Decode v1 metainfo and check the exact original info bytes against the magnet."""
    if len(payload) > MAX_SIZE:
        raise ValueError('Oversized metadata')
    pos = nodes = 0

    def read(depth=0):
        nonlocal pos, nodes
        nodes += 1
        if depth > 16 or nodes > 60000 or pos >= len(payload):
            raise ValueError('Invalid bencode')
        marker = payload[pos:pos+1]
        pos += 1
        if marker in (b'd', b'l'):
            obj = {} if marker == b'd' else []
            while payload[pos:pos+1] != b'e':
                if marker == b'l':
                    obj.append(read(depth+1))
                    continue
                key = read(depth+1)
                if not isinstance(key, bytes) or key in obj:
                    raise ValueError('Invalid key')
                start = pos
                obj[key] = read(depth+1)
                if depth == 0 and key == b'info':
                    actual = hashlib.sha1(payload[start:pos], usedforsecurity=False).hexdigest()
                    if actual != digest.lower():
                        raise ValueError('Wrong info hash')
            pos += 1
            return obj
        if marker == b'i':
            end = payload.index(b'e', pos, pos + 22)
            value = int(payload[pos:end])
            pos = end + 1
            return value
        end = payload.index(b':', pos, pos + 9)
        token = payload[pos-1:end]
        if not token.isdigit():
            raise ValueError('Invalid byte string')
        pos = end + 1 + int(token)
        if pos > len(payload):
            raise ValueError('Truncated string')
        return payload[end+1:pos]

    root = read()
    if pos != len(payload) or not isinstance(root, dict) or not isinstance(root.get(b'info'), dict):
        raise ValueError('Invalid metainfo')
    info = root[b'info']
    name = info.get(b'name.utf-8', info.get(b'name'))
    rows = info.get(b'files', [{b'path': [name], b'length': info.get(b'length')}])
    if not isinstance(rows, list) or not 1 <= len(rows) <= 5000 or not isinstance(name, bytes):
        raise ValueError('Invalid files')
    files = []
    for row in rows:
        if not isinstance(row, dict) or type(row.get(b'length')) is not int or row[b'length'] < 0:
            raise ValueError('Invalid file length')
        path = row.get(b'path.utf-8', row.get(b'path'))
        if not isinstance(path, list) or not path or not all(isinstance(p, bytes) for p in path):
            raise ValueError('Invalid file path')
        parts = [name, *path] if b'files' in info else path
        if sum(map(len, parts)) > 2048:
            raise ValueError('Oversized file name')
        files.append((b'/'.join(parts).decode('utf-8', 'replace'), row[b'length']))
    return files


def fetch(digest):
    if not re.fullmatch('[a-fA-F0-9]{40}', digest):
        raise ValueError('Invalid hash')
    url = 'https://itorrents.net/torrent/' + digest.upper() + '.torrent'
    req = urllib.request.Request(url, headers={'User-Agent': catalog.USER_AGENT})
    with urllib.request.build_opener(catalog.NoRedirect).open(req, timeout=6) as response:
        return torrent_files(response.read(MAX_SIZE+1), digest)


def episode_numbers(files):
    """Only unambiguous numbered videos. Ignore samples, extras and duplicate episodes."""
    numbers = Counter()
    for path, size in files:
        if size < 16 * 1024**2 or not VIDEO.search(path) or EXTRA.search(path):
            continue
        name = path.replace('\\', '/').rsplit('/', 1)[-1]
        matches = list(NUMBER.finditer(name))
        if len(matches) != 1:
            continue
        m = matches[0]
        if re.match(r'[ ._-]*e\d', name[m.end():], re.I):
            continue
        numbers[int(m[1] or m[2]), int(m[3])] += 1
    result = {}
    for (season, number), count in numbers.items():
        if season and number and count == 1:
            result.setdefault(season, set()).add(number)
    return result
