"""Persistent, independently replaceable BASE and current module directories."""
from datetime import date
from pathlib import Path
import hashlib
import re
import tempfile
import shutil

import public_corpus as corpus

PROFILE = 'public-nl-eu-layers-v1'
MODULES = tuple(corpus.OUTPUTS)
CHUNK = 32 * 1024 * 1024


def calendar_day(value):
    if date.fromisoformat(value).isoformat() != value:
        raise ValueError('Expected YYYY-MM-DD')
    return value


def required_bases(previous, start):
    calendar_day(start)
    dates = previous['baseDates'] if previous and previous.get('profile') == PROFILE else {}
    return [module for module in MODULES if module not in dates or calendar_day(dates[module]) < start]


def entries(directory):
    manifest = corpus.json_file(directory / 'manifest.json')
    seen = set()
    for act in manifest['acts']:
        record = act['sourceArchive']
        if not re.fullmatch(r'[A-Za-z0-9_.-]+\.sources\.json', record['name']):
            raise ValueError('Unexpected public source catalog')
        for entry in corpus.json_file(directory / record['name'])['entries']:
            sha = entry['sha256']
            if not re.fullmatch('[a-f0-9]{64}', sha):
                raise ValueError('Invalid source object digest')
            if sha not in seen:
                yield sha
                seen.add(sha)


def save_sources(directory, cache):
    for sha in entries(directory):
        blob = cache / 'blobs' / str(int(sha[0], 16) % 8) / (sha + '.bin')
        target = directory / 'sources' / sha
        target.mkdir(parents=True)
        digest = hashlib.sha256()
        with blob.open('rb') as stream:
            part = 0
            while chunk := stream.read(CHUNK):
                digest.update(chunk)
                (target / f'{part:06d}').write_bytes(chunk)
                part += 1
        if digest.hexdigest() != sha or not part:
            raise ValueError('Verified source bytes required')


def seed_sources(directory, cache, base):
    for sha in entries(directory):
        folder = cache / 'blobs' / str(int(sha[0], 16) % 8)
        if any(path.is_symlink() for path in (cache, folder.parent, folder)):
            raise ValueError('Unsafe source cache path')
        folder.mkdir(parents=True, exist_ok=True)
        blob = folder / (sha + '.bin')
        with tempfile.TemporaryDirectory(dir=folder) as staging:
            temp = Path(staging) / 'source.bin'
            with temp.open('w+b') as stream:
                for part in sorted((base / 'sources' / sha).iterdir()):
                    with part.open('rb') as source:
                        shutil.copyfileobj(source, stream)
                stream.seek(0)
                if hashlib.file_digest(stream, 'sha256').hexdigest() != sha:
                    raise ValueError('Persisted BASE source checksum mismatch')
            temp.replace(blob)


def split_catalogs(directory, limit):
    for catalog in directory.glob('*.sources.json'):
        if catalog.stat().st_size <= limit:
            continue
        parts = directory / 'parts' / catalog.name
        parts.mkdir(parents=True)
        with catalog.open('rb') as stream:
            index = 0
            while chunk := stream.read(CHUNK):
                (parts / f'{index:06d}').write_bytes(chunk)
                index += 1
        catalog.unlink()
