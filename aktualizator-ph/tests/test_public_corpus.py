"""Publication lifecycle exercised against a local, isolated data ref."""
from datetime import date
from pathlib import Path
import hashlib
import os
import shutil
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import public_corpus as corpus
import public_github as public

FROM = '2025-01-01'
TO = '2026-11-19'
CODE = 'a' * 40
CONFIG = 'b' * 64


def dump(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(corpus.canonical(value))


def receipt(file, content):
    return {'name': file, 'size': len(content), 'md5': hashlib.md5(content).hexdigest(),
            'sha256': corpus.digest(content)}


def pair(app, date, label, proof):
    for module, directory in corpus.OUTPUTS.items():
        output = app / directory
        output.mkdir(parents=True, exist_ok=True)
        body = (label + ' official fixture\n').encode()
        source = corpus.canonical({'entries': [{'name': f'toestand/{label}.xml', 'kind': 'BWB-Toestand',
                                                'sha256': corpus.digest(body)}], 'range': {'observedOn': date}})
        (output / 'law.md').write_bytes(body)
        (output / '01_fixture.sources.json').write_bytes(source)
        act = {'files': [receipt('law.md', body)], 'sourceArchive': receipt('01_fixture.sources.json', source)}
        if module == 'NL':
            act.update(bwbId='BWBR0005290', sourceStates=[{'key': label, 'validFrom': FROM, 'validTo': None}])
        else:
            act.update(celex='32025D2591', documents=[
                {'celex': '32025D2591', 'language': 'EN', 'metadata': {'resource_legal_date_application': [FROM]},
                 'sourceSha256': corpus.digest(body), 'inputBodyHash': corpus.digest(body)}])
        dump(output / 'manifest.json', {'jurisdiction': 'NL' if module == 'NL' else 'EU', 'rangeFrom': FROM,
                                       'rangeTo': date, 'generatedAt': 'technical marker', 'acts': [act]})
        (output / 'INDEX.md').write_text('# Fixture\n')
        (output / 'REPORT.md').write_text('Technical report\n')
    files = {name: file for module, directory in corpus.OUTPUTS.items()
             for name, file in corpus.files_at(app / directory, module + '/').items()}
    dump(proof, {'audit': {'status': 'PASS', 'results': [
        {'jurisdiction': name, 'completeness': 'COMPLETE', 'range': [FROM, date]} for name in ('NL', 'EU')]},
        'files': corpus.hashes(files)})


class FileBasedPublicationTests(unittest.TestCase):
    def test_only_canonical_calendar_days_trigger_publication_transitions(self):
        for text, expected in [('2026-11-19', 1), ('20261119', 0), ('2026-W47-4', 0), ('2026-11-31', 0)]:
            with self.subTest(text=text):
                facts = {'law': {'dates': {'resource_legal_date_application': [text]}}}
                self.assertEqual(corpus.dated_transitions(facts, date(2026, 11, 18), date(2026, 11, 20)), expected)

    def test_prior_inventory_order_and_checksum(self):
        history = dict(name='NL/history/a.md', bytes=1, sha256='a' * 64)
        index = dict(name='NL/history.json', bytes=2, sha256='b' * 64)
        public.verify_prior_inventory([index, history], [history, index])
        with self.assertRaisesRegex(ValueError, 'Prior corpus changed'):
            public.verify_prior_inventory([index, {**history, 'sha256': 'c' * 64}], [history, index])

    def test_two_phase_publication_noop_and_failed_attempt_leave_one_valid_ref(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            app = root / 'app'
            state = app / '.public-state'
            control = app / '.public-control'
            remote = root / 'remote.git'
            public.git(root, 'init', '--quiet', '--bare', str(remote))
            dump(control / 'admission.json', {'accepted': True, 'sha': CODE})
            lease = Mock()
            lease.read.return_value = (CODE, {'status': 'RUNNING'})
            with patch.multiple(public, APP=app, STATE=state, CONTROL=control), \
                patch.object(public, 'data_remote', return_value=str(remote)), \
                patch.object(public, 'state_store', return_value=lease), \
                patch.object(public, 'configuration_digest', return_value=CONFIG), \
                patch.object(public, 'executable_digest', return_value=CONFIG), \
                patch.object(public, 'authenticated_environment', return_value=None):
                request = {'previousSha': '', 'revision': CODE, 'build': True, 'initialize': True,
                           'baseModules': ['NL','UE'], 'rangeFrom': FROM,
                           'rangeTo': TO, 'executionSha256': CONFIG, 'configSha256': CONFIG}
                dump(state / 'request.json', request)
                pair(state / 'base', FROM, 'historical', state / 'base/verified.json')
                body = (state / 'base/output/law.md').read_bytes()
                sha = corpus.digest(body)
                blob = app / '.source-cache/blobs' / str(int(sha[0], 16) % 8) / (sha + '.bin')
                blob.parent.mkdir(parents=True)
                blob.write_bytes(body)
                public.publish(True)
                base_sha, base = public.restore_previous(str(remote), state / 'restored')
                for module in ('NL', 'UE'):
                    self.assertTrue((state / 'restored/BASE' / module / 'law.md').is_file())
                self.assertFalse((state / 'restored/AKTUALNE').exists())
                shutil.rmtree(app / '.source-cache')
                public.seed()
                self.assertEqual(blob.read_bytes(), body)
                pair(app, TO, 'current', state / 'build/verified.json')
                (app / 'output-ue/law.md').write_text('Modified after audit')
                with self.assertRaisesRegex(ValueError, 'after validation'):
                    public.publish()
                self.assertEqual(public.git(remote, 'rev-parse', 'dane').stdout.decode().strip(), base_sha)
                shutil.rmtree(state / 'snapshot')
                pair(app, TO, 'current', state / 'build/verified.json')
                public.publish()
                current_sha, current = public.restore_previous(str(remote), state / 'prior')
                self.assertEqual([r for r in current['files'] if r['name'].startswith('BASE/')],
                                 [r for r in base['files'] if r['name'].startswith('BASE/')])
                self.assertIn('current', (state / 'prior/AKTUALNE/UE/law.md').read_text())
                request = corpus.json_file(state / 'request.json')
                request.update(initialize=False, previousSha=current_sha, baseSnapshot='prior',
                               priorDirectory='prior/AKTUALNE')
                dump(state / 'request.json', request)
                dump(state / 'previous-publication.json', current)
                # The next attempt has a fresh control directory and identical verified inputs.
                for name in ('publication.json', 'publication-attempt.json'):
                    (control / name).unlink()
                shutil.rmtree(state / 'snapshot')
                pair(app, TO, 'current', state / 'build/verified.json')
                public.publish()
                with patch.dict(os.environ, GITHUB_OUTPUT=str(root / 'result-output'),
                                GITHUB_STEP_SUMMARY=str(root / 'summary')):
                    public.report()
                self.assertEqual((root / 'result-output').read_text().strip(), 'result=NO_CHANGE')
                self.assertEqual(public.git(remote, 'rev-parse', 'dane').stdout.decode().strip(), current_sha)
                wait = state / 'wait.md'
                self.assertIn('# NO_CHANGE', wait.read_text())
                self.assertIn(current_sha, wait.read_text())
                if os.environ.get('PUBLIC_FIXTURE_WAIT_PATH'):
                    shutil.copyfile(wait, os.environ['PUBLIC_FIXTURE_WAIT_PATH'])
                request.update(baseModules=['NL'], baseSnapshot='prior',
                               previousSha=public.git(remote, 'rev-parse', 'dane').stdout.decode().strip())
                dump(state / 'request.json', request)
                dump(state / 'previous-publication.json', current)
                shutil.rmtree(state / 'saved-base')
                proof = corpus.json_file(state / 'base/verified.json')
                proof['files'] = [r for r in proof['files'] if r['name'].startswith('NL/')]
                proof['audit']['results'] = [r for r in proof['audit']['results'] if r['jurisdiction'] == 'NL']
                dump(state / 'base/verified.json', proof)
                public.publish(True)
                _, mixed = public.restore_previous(str(remote), state / 'mixed')
                self.assertFalse((state / 'mixed/AKTUALNE/NL').exists())
                self.assertTrue((state / 'mixed/AKTUALNE/UE/law.md').exists())

    def test_base_dates_are_compared_independently_and_include_equality(self):
        previous = {'profile': public.layers.PROFILE, 'baseDates': {'NL': FROM, 'UE': TO}}
        self.assertEqual(public.layers.required_bases(previous, FROM), [])
        self.assertEqual(public.layers.required_bases(previous, TO), ['NL'])
        self.assertEqual(public.layers.required_bases(None, TO), ['NL','UE'])

    def test_readme_only_data_branch_keeps_its_lease_for_bootstrap(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            remote = root / 'data.git'
            seed = root / 'seed'
            seed.mkdir()
            public.git(root, 'init', '--bare', '--quiet', str(remote))
            public.git(seed, 'init', '--quiet', '--initial-branch=dane')
            (seed / 'README.md').write_text('Empty corpus fixture\n')
            public.git(seed, 'add', 'README.md')
            public.git(seed, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
                       'commit', '--quiet', '-m', 'Empty corpus')
            public.git(seed, 'push', '--quiet', str(remote), 'dane')
            previous_sha, snapshot = public.restore_previous(str(remote), root / 'restored')
            self.assertIsNone(snapshot)
            self.assertEqual(previous_sha, public.git(seed, 'rev-parse', 'HEAD').stdout.decode().strip())

    def test_transition_uses_legal_effects_not_technical_dates(self):
        facts = {'BWBR0002638/v1': {'dates': {'observedOn': '2026-11-19'},
                                   'effectDates': {'inwerkingtredingsdatum': ['2026-11-19']}},
                 'other': {'dates': {'work_date_document': ['2026-11-19']}}}
        self.assertEqual(corpus.dated_transitions(facts, date(2026, 11, 18), date(2026, 11, 19)), 1)
        self.assertEqual(corpus.dated_transitions(facts, date(2026, 11, 19), date(2026, 11, 20)), 0)

    def test_wti_source_identity_churn_does_not_count_as_a_legal_change(self):
        with tempfile.TemporaryDirectory() as temp:
            paths = {name: Path(temp) / name for name in ('old', 'new')}
            event = {'locator': '/details[1]', 'date': {'value': FROM},
                     'fields': [{'locator': 'betreft[1]/text()', 'value': 'Aanhangig'}]}
            for name, folder in paths.items():
                dump(folder / 'manifest.json', {'rangeTo': TO, 'acts': [
                    {'bwbId': 'BWBR0005290', 'sourceArchive': {'name': '01_fixture.sources.json'}}
                ]})
                dump(folder / '01_fixture.sources.json', {'entries': [
                    {'kind': 'BWB-WTI', 'metadata': {'wtiHistory': {'events': [
                        dict(event, technicalId='technical-wti-' + name)
                    ]}}}
                ]})
            self.assertEqual(corpus.compare({'NL': paths['old']}, {'NL': paths['new']}), {'NL': 0})
            path = paths['new'] / '01_fixture.sources.json'
            catalog = corpus.json_file(path)
            updated = catalog['entries'][0]['metadata']['wtiHistory']['events'][0]
            updated['fields'][0]['value'] = 'Ingetrokken'
            dump(path, catalog)
            self.assertEqual(corpus.compare({'NL': paths['old']}, {'NL': paths['new']}), {'NL': 1})

    def test_changed_integral_image_counts_even_when_text_and_date_are_unchanged(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            paths = {name: root / name for name in ('old', 'new')}
            for name, folder in paths.items():
                dump(folder / 'manifest.json', {'acts': [], 'rangeTo': TO})
                dump(folder / 'IMAGE_INDEX.json', {'assets': [{'name': 'graphic.png', 'sha256': corpus.digest(name.encode())}],
                    'occurrences': [{'documentId': '32025D2591', 'version': '32025D2591', 'language': 'EN',
                                     'sourceLocator': '/p[1]/img[1]', 'kind': 'img', 'target': 'graphic.png'}]})
            self.assertEqual(corpus.compare({'UE': paths['old']}, {'UE': paths['new']}), {'UE': 1})

    def test_size_gate_is_per_module_and_allows_a_smaller_file(self):
        before = {'NL': 100, 'UE': 100}
        corpus.require_monotonic(before, {'NL': 101, 'UE': 100})
        for after, module in [({'NL': 99, 'UE': 1000}, 'NL'), ({'NL': 1000, 'UE': 99}, 'UE')]:
            with self.assertRaisesRegex(ValueError, f'shrank after merge: {module}'):
                corpus.require_monotonic(before, after)

    def test_large_catalog_externalizes_native_metadata_and_keeps_request_identity(self):
        catalog = {'entries': [{'name': 'original.xml', 'kind': 'BWB-WTI',
                                'metadata': {'wtiHistory': {'events': ['official value' * 100]}}}],
                   'unitHistory': {'sources': ['original.xml']}}
        with tempfile.TemporaryDirectory() as temp, patch.object(corpus, 'EVIDENCE_SPLIT', 100):
            target = Path(temp)
            save = lambda name, body: corpus.install_evidence(target, name, body)
            data = corpus.public_catalog(catalog, save)
            (target / '01_fixture.sources.json').write_bytes(data)
            restored = corpus.read_catalog(target, {'sourceArchive': {'name': '01_fixture.sources.json'}})
            self.assertEqual(restored['entries'][0]['metadata'], catalog['entries'][0]['metadata'])
            ref = restored['unitHistoryRefs']['sources']
            self.assertEqual(corpus.read_evidence(target, ref), corpus.canonical(['original.xml']))
            (target / ref['name']).write_bytes(b'changed')
            with self.assertRaisesRegex(ValueError, 'checksum'):
                corpus.read_evidence(target, ref)

    def test_history_is_validated_even_after_outer_hashes_are_recalculated(self):
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            (directory / 'NL').mkdir()
            dump(directory / 'NL/history.json', {'snapshots': [
                {'id': 'a' * 64, 'files': {'manifest.json': {'path': 'manifest.json', 'sha256': 'b' * 64}}}]})
            dump(directory / 'NL/manifest.json', {'acts': []})
            rows = corpus.hashes(corpus.files_at(directory))
            with self.assertRaisesRegex(ValueError, 'History references'):
                corpus.check_history(directory, rows)


if __name__ == '__main__':
    unittest.main()
