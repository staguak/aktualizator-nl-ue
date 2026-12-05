import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import zipfile
import sys
import subprocess

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))

spec = importlib.util.spec_from_file_location('verify_official_output', Path(__file__).resolve().parents[1] / 'scripts/verify_official_output.py')
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


class OfficialAudit(unittest.TestCase):
    def test_blocking_source_examples_preserve_total_and_identify_document(self):
        issue = dict(code='RDF_NOTICE_UNAVAILABLE', classification='METADATA_INCOMPLETE',
                     documentId='32024R0001', representation='RDF', message='retrieval details')
        summary = {'unresolvedSources': 0}
        index = {'identifier': '32024R0002', 'sourceIssues': [
            dict(issue, code='FORMEX_NOT_PUBLISHED', classification='NOT_OBSERVED'), issue]}
        audit.record_unresolved_sources(summary, index)
        self.assertEqual(summary['unresolvedSourceExamples'], [dict(
            act=index['identifier'], code=issue['code'], classification=issue['classification'],
            documentId=issue['documentId'], representation='RDF')])
        index['sourceIssues'] = [dict(code='DOCUMENT_UNAVAILABLE', classification='SOURCE_UNAVAILABLE')] * 10
        audit.record_unresolved_sources(summary, index)
        self.assertEqual(summary['unresolvedSources'], 11)
        self.assertEqual(len(summary['unresolvedSourceExamples']), 10)

    def test_date_profile_checks_current_and_legacy_consolidation_evidence(self):
        identifier = '32004R0883'
        predicate = audit.CDM + 'act_consolidated_layer'
        body = json.dumps({'results': {'bindings': [{
            'id': {'value': identifier}, 'p': {'value': predicate}, 'v': {'type': 'literal', 'value': '0001'}
        }]}}).encode()
        url = 'https://publications.europa.eu/webapi/rdf/sparql'
        entry = dict(kind='CELLAR-SPARQL', name='discovery.json', url=url)
        observation = dict(scope={'celex': identifier}, predicate=predicate, originalValue='0001',
                           type='literal', sourceUrl=url, sourceSha256=hashlib.sha256(body).hexdigest())
        document = dict(celex=identifier, language='EN', officialDates=[observation], applicability=dict(
            checkedScope=[], addressedTo=[], sourceEvidence=[], status='APPLICABILITY_UNKNOWN',
            legalEffectScope='UNDETERMINED', unitApplicability='APPLICABILITY_UNKNOWN'))
        with tempfile.TemporaryFile() as temp, zipfile.ZipFile(temp, 'w') as archive:
            archive.writestr(entry['name'], body)
            def verify():
                audit.verify_eu_catalog_evidence({'documents': [document]}, {'entries': [entry]}, archive, ['EN', 'FR'])
            verify()
            document['officialDateProfile'] = 'cdm-date-fields-v2'
            with self.assertRaisesRegex(ValueError, 'date observations'):
                verify()
            document['officialDates'] = []
            verify()

    def test_addressee_cannot_establish_unit_applicability(self):
        scope = dict(status='APPLICABILITY_UNKNOWN', checkedScope=['NL'], addressedTo=[], sourceEvidence=[],
                     legalEffectScope='UNDETERMINED', unitApplicability='APPLICABILITY_UNKNOWN')
        document = dict(celex='32024L0001', language='EN', applicability=scope)
        def verify():
            audit.verify_eu_catalog_evidence({'documents': [document]}, {'entries': []}, None, ['EN', 'FR', 'NL'])
        verify()
        scope['unitApplicability'] = 'APPLICABILITY_CONFIRMED'
        with self.assertRaisesRegex(ValueError, 'unit applicability'):
            verify()

    def fixture(self, directory, language='PL'):
        celex = '32024R0001'
        codes = {'EN': 'ENG', 'PL': 'POL', 'NL': 'NLD', 'FR': 'FRA'}
        entries, docs, members = [], [], {}
        work = 'https://publications.europa.eu/resource/cellar/12345678-1234-1234-1234-123456789012'
        for lang in ['EN', language] if language != 'EN' else ['EN']:
            rows = [dict(work={'value': work}, expression={'value': work+'.0001'}, manifestation={'value': work+'.0001.03'},
                         language={'value': 'http://publications.europa.eu/resource/authority/language/'+codes[lang]},
                         format={'value': 'xhtml'}, item={'value': work+'.0001.03/DOC_1'})]
            data = json.dumps({'results': {'bindings': rows}}).encode()
            metadata = dict(celex=celex, language=lang, work=work, rows=[{k: v['value'] for k, v in rows[0].items() if k != 'language'}])
            members[lang+'.json'] = data
            entries.append(dict(name=lang+'.json', kind='CELLAR-WEMI-index', metadata=metadata, size=len(data), md5=audit.md5(data)))
        data = b'\xef\xbb\xbf<html><body>Full official legal text</body></html>'
        members['text.xhtml'] = data
        url=work+'.0001.03/DOC_1'
        entries.append(dict(name='text.xhtml',url=url, kind='CELLAR-XHTML', metadata=dict(celex=celex, language=language), size=len(data), md5=audit.md5(data)))
        from verify_eu_headers import expected_header
        docs.append(dict(celex=celex, language=language, sourceSha256=hashlib.sha256(data).hexdigest(),header=expected_header(data,url,celex,[]), legalStructure={'profile':'legal-structure-v1'}))
        index = dict(identifier=celex, range={'from':'2024-01-01','to':'2026-11-14'}, entries=entries, warnings=[])
        with zipfile.ZipFile(directory/'source.zip','w') as archive:
            archive.writestr('manifest.json',json.dumps(index))
            for name, raw in members.items():archive.writestr(name,raw)
        archive = directory/'source.zip'
        record = dict(name=archive.name, size=archive.stat().st_size, md5=audit.md5(archive.read_bytes()), entryCount=len(entries))
        manifest = dict(jurisdiction='EU', officialSources={'originalBytes':True}, rangeFrom='2024-01-01', rangeTo='2026-11-14',
                        acts=[dict(celex=celex, files=[], sourceArchive=record, documents=docs)])
        for name in ['INDEX.md','REPORT.md']: (directory/name).write_text('Control\n')
        (directory/'manifest.json').write_text(json.dumps(manifest))

    def test_distinct_language_indexes_and_bom_bound_originals_pass_all_supported_text_languages(self):
        for language in ['EN','PL','NL','FR']:
            with self.subTest(language=language), tempfile.TemporaryDirectory() as tmp:
                directory=Path(tmp);self.fixture(directory,language)
                self.assertEqual(audit.audit(directory,'EU')['acts'],1)

    def test_language_index_cannot_claim_a_different_returned_language(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory=Path(tmp);self.fixture(directory,'PL')
            manifest=json.loads((directory/'manifest.json').read_bytes())
            manifest['acts'][0]['documents'][0]['language']='FR'
            (directory/'manifest.json').write_text(json.dumps(manifest))
            with self.assertRaises((AssertionError,KeyError)):audit.audit(directory,'EU')

    def test_external_legal_version_indexes_are_audited_and_tampering_is_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory=Path(tmp);self.fixture(directory,'PL')
            manifest=json.loads((directory/'manifest.json').read_bytes())
            doc=manifest['acts'][0]['documents'][0]
            logical=dict(profile='legal-structure-v1',corpus='EU',documentId=doc['celex'],version=doc['celex'],language='PL',sourceSha256=doc['sourceSha256'])
            raw=json.dumps(logical).encode();sha=hashlib.sha256(raw).hexdigest();name='LEGAL_'+sha+'.json'
            (directory/name).write_bytes(raw)
            doc['legalStructure']=dict(profile='legal-document-reference-v1',file=name,size=len(raw),sha256=sha,**{k:logical[k] for k in ['corpus','documentId','version','language','sourceSha256']})
            manifest['legalDocumentStorage']='legal-document-files-v1'
            (directory/'manifest.json').write_text(json.dumps(manifest))
            self.assertEqual(audit.audit(directory,'EU')['acts'],1)
            (directory/name).write_bytes(raw.replace(b'PL',b'FR'))
            with self.assertRaises(AssertionError):audit.audit(directory,'EU')

    def test_independent_python_auditors_reject_optimized_execution(self):
        """With -O all assert-based integrity checks disappear; audits must fail closed."""
        scripts=Path(__file__).resolve().parents[1]/'scripts'
        modules=('verify_official_output','verify_formex_package',
                 'verify_inline_images','verify_eu_headers','verify_unit_fields')
        for name in modules:
            with self.subTest(module=name):
                program=('import sys\n'
                         'sys.path.insert(0,sys.argv[1])\n'
                         'import '+name+'\n')
                run=subprocess.run([sys.executable,'-O','-c',program,str(scripts)],
                                   input='{}',text=True,capture_output=True,check=False)
                self.assertNotEqual(run.returncode,0,name+' accepted optimized execution')
                self.assertIn('Required legal-audit assertions are disabled by optimized Python',
                              run.stderr,name+' did not reject missing integrity checks')
