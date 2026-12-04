import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fetchSourceFile,sourceBlob} from './source-cache.js';
import {prepareSvgImage} from './svg-image-source.js';
import {publicPreflight,verifyUnchangedSources} from './public-preflight.js';

test('preflight requires a verified prior blob and falls back for an unverified full response or remote failure',async()=>{
  const cache=fs.mkdtempSync(path.join(os.tmpdir(),'public-preflight-'));
  const url='https://publications.europa.eu/webapi/rdf/sparql?query=fixture';
  const headers={Accept:'application/sparql-results+json'};
  try{
    const body=await fetchSourceFile(url,headers,{cacheDir:cache,fetcher:async()=>new Response('official fixture',{
      headers:{ETag:'"verified"', 'Content-Type':'application/sparql-results+json'}
    })});
    const request={requestedUrl:url,kind:'CELLAR-SPARQL',sha256:body.sha256!,verificationRequest:{headers}};
    const unchanged=await verifyUnchangedSources([request,request],cache,async(_url,options)=>{
      assert.equal(new Headers(options?.headers).get('if-none-match'),'"verified"');
      return new Response(null,{status:304});
    });
    assert.deepEqual(unchanged,{status:'NO_CHANGE',checked:1});
    for(const response of ['official fixture','new content']){
      assert.deepEqual(await verifyUnchangedSources([request],cache,async()=>new Response(response,{headers:{ETag:'"verified"'}})),
        {status:'UNKNOWN',checked:0});
    }
    assert.equal((await verifyUnchangedSources([request],cache,async()=>new Response(null,{status:503}))).status,'UNKNOWN');
    fs.writeFileSync(sourceBlob(cache,body.sha256!),Buffer.from('changed'));
    let contacted=false;
    assert.equal((await verifyUnchangedSources([request],cache,async()=>{contacted=true;return new Response(null,{status:304});})).status,'UNKNOWN');
    assert.equal(contacted,false);
  }finally{fs.rmSync(cache,{recursive:true,force:true});}
});

test('CELLAR XHTML can retry a weak tag only with the same strong tag and date on 304',async()=>{
  const cache=fs.mkdtempSync(path.join(os.tmpdir(),'public-preflight-cellar-tag-'));
  const url='https://publications.europa.eu/resource/cellar/050dd964-4f94-4c61-ab50-89217a0d90e2.0004.01/DOC_1';
  const headers={Accept:'application/xhtml+xml,text/html;q=0.9','Accept-Language':'eng'};
  const strong='"Con-20190718183626000"',weak='W/'+strong,date='Thu, 18 Jul 2019 16:36:26 GMT';
  try{
    const body=await fetchSourceFile(url,headers,{cacheDir:cache,fetcher:async()=>new Response('source',{
      headers:{ETag:weak,'Last-Modified':date}
    })});
    const request={requestedUrl:url,kind:'CELLAR-XHTML',sha256:body.sha256!,verificationRequest:{headers}};
    for(const trial of [
      {first:weak,second:strong,date,expected:'NO_CHANGE',calls:2},
      {first:weak,second:weak,date,expected:'UNKNOWN',calls:2},
      {first:weak,second:'"Con-20190718183626001"',date,expected:'UNKNOWN',calls:2},
      {first:weak,second:strong,date:'Fri, 19 Jul 2019 16:36:26 GMT',expected:'UNKNOWN',calls:2},
      {first:strong,second:strong,date,expected:'UNKNOWN',calls:1}
    ]){
      let calls=0,cancelled=false;
      const result=await verifyUnchangedSources([request],cache,async(input,options)=>{
        const sent=new Headers(options?.headers);
        assert.equal(input,url);
        assert.equal(sent.get('accept-language'),'eng');
        assert.equal(sent.get('if-modified-since'),date);
        if(++calls===1){
          assert.equal(sent.get('if-none-match'),weak);
          return new Response(new ReadableStream({cancel(){cancelled=true;}}),
            {headers:{ETag:trial.first,'Last-Modified':date}});
        }
        assert(cancelled);
        assert.equal(sent.get('if-none-match'),strong);
        assert.equal(options?.redirect,'manual');
        return new Response(null,{status:304,headers:{ETag:trial.second,'Last-Modified':trial.date}});
      });
      assert.deepEqual(result,{status:trial.expected,checked:trial.expected==='NO_CHANGE'?1:0});
      assert.equal(calls,trial.calls);
      assert(cancelled);
    }
  }finally{fs.rmSync(cache,{recursive:true,force:true});}
});

test('BWB verification retains its official request headers without admitting arbitrary headers',async()=>{
  const cache=fs.mkdtempSync(path.join(os.tmpdir(),'public-preflight-bwb-'));
  const url='https://zoekservice.overheid.nl/sru/Search?version=2.0';
  const headers={Accept:'application/xml','User-Agent':'NL-Law-Updater/1.0','Cache-Control':'no-cache',Pragma:'no-cache'};
  try{
    const body=await fetchSourceFile(url,headers,{cacheDir:cache,fetcher:async()=>new Response('<response/>',{
      headers:{ETag:'"bwb-verified"','Content-Type':'application/xml'}
    })});
    assert.deepEqual(body.cacheHint?.headers,headers);
    const request={requestedUrl:url,kind:'SRU-2.0',sha256:body.sha256!,verificationRequest:{headers}};
    const unchanged=await verifyUnchangedSources([request],cache,async(_url,options)=>{
      const retained=new Headers(options?.headers);
      for(const [name,value] of Object.entries(headers))assert.equal(retained.get(name),value);
      assert.equal(retained.get('if-none-match'),'"bwb-verified"');
      return new Response(null,{status:304});
    });
    assert.deepEqual(unchanged,{status:'NO_CHANGE',checked:1});
    for(const invalid of [
      {...request,requestedUrl:'https://publications.europa.eu/webapi/rdf/sparql'},
      {...request,verificationRequest:{headers:{...headers,Authorization:'unapproved'}}},
      {...request,requestedUrl:'invalid-url'}
    ])assert.deepEqual(await verifyUnchangedSources([request,invalid],cache,async()=>assert.fail('invalid evidence must not start requests')),
      {status:'UNKNOWN',checked:0});
  }finally{fs.rmSync(cache,{recursive:true,force:true});}
});

test('an official SRU catalog can prove unchanged bytes without an HTTP validator',async()=>{
  const cache=fs.mkdtempSync(path.join(os.tmpdir(),'public-preflight-sru-'));
  const body='<searchRetrieveResponse/>';
  const headers={Accept:'application/xml','User-Agent':'NL-Law-Updater/1.0'};
  const request={requestedUrl:'https://zoekservice.overheid.nl/sru/Search?version=2.0&operation=searchRetrieve&x-connection=BWB',
    kind:'SRU-2.0',sha256:createHash('sha256').update(body).digest('hex'),verificationRequest:{headers}};
  try{
    const matched=await verifyUnchangedSources([request],cache,async()=>new Response(body));
    assert.deepEqual(matched,{status:'NO_CHANGE',checked:1});
    assert.equal((await verifyUnchangedSources([request],cache,async()=>new Response('<different/>'))).status,'CHANGED');
    assert.equal((await verifyUnchangedSources([request],cache,async()=>new Response(null,{status:503}))).status,'UNKNOWN');
    let contacted=false;
    const anotherEndpoint={...request,requestedUrl:'https://zoekservice.overheid.nl/other'};
    const rejected=await verifyUnchangedSources([anotherEndpoint],cache,async()=>{contacted=true;return new Response(body);});
    assert.equal(rejected.status,'UNKNOWN');
    assert.equal(contacted,false);
  }finally{fs.rmSync(cache,{recursive:true,force:true});}
});

test('official CELLAR metadata can prove unchanged bytes without downloading unvalidated documents',async()=>{
  const cache=fs.mkdtempSync(path.join(os.tmpdir(),'public-preflight-cellar-'));
  const body=JSON.stringify({results:{bindings:[]}});
  const format='application/sparql-results+json';
  const request={requestedUrl:'https://publications.europa.eu/webapi/rdf/sparql?'+new URLSearchParams({query:'SELECT * WHERE {}',format}),
    kind:'CELLAR-SPARQL',sha256:createHash('sha256').update(body).digest('hex'),verificationRequest:{headers:{Accept:format}}};
  const fresh=async(_url:Parameters<typeof fetch>[0],options?:RequestInit)=>{
    assert.equal(new Headers(options?.headers).get('if-none-match'),null);
    return new Response(body);
  };
  try{
    for(const kind of ['CELLAR-SPARQL','CELLAR-WEMI-index','CELLAR-WEMI-empty-index','CELLAR-case-catalog']){
      assert.deepEqual(await verifyUnchangedSources([{...request,kind}],cache,fresh),{status:'NO_CHANGE',checked:1});
    }
    assert.equal((await verifyUnchangedSources([request],cache,async()=>new Response(body+' '))).status,'CHANGED');
    for(const response of [
      new Response(null,{status:503}),
      new Response(body,{headers:{'Content-Length':'16000001'}}),
      new Response(null,{status:302,headers:{Location:'https://eur-lex.europa.eu/other'}})
    ])assert.equal((await verifyUnchangedSources([request],cache,async()=>response)).status,'UNKNOWN');
    for(const ineligible of [
      {...request,requestedUrl:request.requestedUrl.replace('/webapi/rdf/sparql','/resource/celex/32003L0088')},
      {...request,kind:'CELLAR-XHTML'},
    ])assert.deepEqual(await verifyUnchangedSources([ineligible],cache,async()=>assert.fail('unverified bodies require a full audit')),
      {status:'UNKNOWN',checked:0});
  }finally{fs.rmSync(cache,{recursive:true,force:true});}
});

test('preflight verifies direct graphics and needs exact evidence for language fallback',async()=>{
  const state=fs.mkdtempSync(path.join(os.tmpdir(),'public-preflight-images-'));
  const cache=path.join(state,'cache');
  const write=(name:string,value:unknown)=>fs.writeFileSync(path.join(state,name),JSON.stringify(value));
  const range={rangeFrom:'2025-01-01',rangeTo:'2026-11-19',observedOn:'2026-11-19'};
  const imageUrl='https://publications.europa.eu/image.jpg';
  try{
    const seed=async(kind:string,requestedUrl:string,accept:string)=>{
      const headers={Accept:accept};
      const body=await fetchSourceFile(requestedUrl,headers,{cacheDir:cache,fetcher:async()=>new Response(kind,{headers:{ETag:'"prior"'}})});
      return {kind,requestedUrl,sha256:body.sha256!,verificationRequest:{headers}};
    };
    const nl=await Promise.all(['SRU-2.0','BWB-WTI','BWB-Toestand'].map(kind=>seed(kind,'https://zoekservice.overheid.nl/'+kind,'application/xml')));
    const format='application/sparql-results+json',catalogBody='{"results":{"bindings":[]}}';
    const eu={kind:'CELLAR-SPARQL',requestedUrl:'https://publications.europa.eu/webapi/rdf/sparql?'+new URLSearchParams({query:'SELECT * WHERE {}',format}),
      sha256:createHash('sha256').update(catalogBody).digest('hex'),verificationRequest:{headers:{Accept:format}}};
    const image=await seed('direct-image',imageUrl,'image/jpeg');
    const source={requestUrl:imageUrl.replace('https:','http:'),sha256:image.sha256};
    const imageIndex={profile:'legal-images-v2',sources:[source]};
    for(const module of ['NL','UE']){
      fs.mkdirSync(path.join(state,'prior',module),{recursive:true});
      write(`prior/${module}/manifest.json`,{acts:[{sourceArchive:{name:'1_fixture.sources.json'}}],
        ...module==='UE'?{imagePackage:{index:{name:'IMAGE_INDEX.json'},assets:[{name:'images/fixture.jpg'}]}}:{}});
      write(`prior/${module}/1_fixture.sources.json`,{entries:module==='NL'?nl:[eu]});
    }
    write('prior/UE/IMAGE_INDEX.json',imageIndex);
    write('request.json',{previousSha:'prior',priorDirectory:'prior',executionSha256:'code',configSha256:'config'});
    write('previous-publication.json',{profile:'public-nl-eu-corpus-v2',...range,executionSha256:'code',configurationSha256:'config'});
    const revalidate:typeof fetch=async(url,options)=>{
      if(url===eu.requestedUrl)return new Response(catalogBody);
      assert.equal(new Headers(options?.headers).get('if-none-match'),'"prior"');
      if(url===imageUrl)assert.equal(new Headers(options?.headers).get('accept'),'image/jpeg');
      return new Response(null,{status:304});
    };
    assert.deepEqual(await publicPreflight(state,cache,range,revalidate),{status:'NO_CHANGE',checked:5});
    fs.unlinkSync(path.join(state,'preflight.json'));
    const svgUrl='https://publications.europa.eu/root.svg';
    const leafUrl='https://publications.europa.eu/leaf.svg';
    const leaf=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0L1 1"/></svg>');
    const root=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><image href="leaf.svg"/></svg>');
    const contentType='image/svg+xml';
    for(const [url,bytes] of [[svgUrl,root],[leafUrl,leaf]] as const){
      await fetchSourceFile(url,{Accept:contentType},{cacheDir:cache,fetcher:async()=>new Response(new Uint8Array(bytes),{headers:{ETag:'"prior"'}})});
    }
    const derived=await prepareSvgImage({bytes:root,url:svgUrl,contentType},svgUrl,svgUrl,
      async url=>({bytes:leaf,url,contentType}));
    const svgSource={requestUrl:svgUrl,responseUrl:svgUrl,sha256:createHash('sha256').update(derived.bytes).digest('hex'),derivation:derived.derivation};
    write('prior/UE/IMAGE_INDEX.json',{...imageIndex,sources:[svgSource]});
    assert.deepEqual(await publicPreflight(state,cache,range,revalidate),{status:'NO_CHANGE',checked:6});
    fs.unlinkSync(path.join(state,'preflight.json'));
    assert.equal((await publicPreflight(state,cache,range,async(url,options)=>url===leafUrl
      ?new Response('updated leaf'):revalidate(url,options)))?.status,'UNKNOWN');
    write('prior/UE/IMAGE_INDEX.json',{...imageIndex,sources:[{...svgSource,sha256:'0'.repeat(64)}]});
    assert.equal(await publicPreflight(state,cache,range,async()=>assert.fail('invalid derivative')),undefined);
    write('prior/UE/IMAGE_INDEX.json',imageIndex);
    const nextDay='2026-11-20';
    for(const later of [{...range,observedOn:nextDay},{...range,observedOn:nextDay,rangeTo:nextDay}]){
      assert.equal(await publicPreflight(state,cache,later,async()=>assert.fail('a calendar change requires a full audit')),undefined);
      assert.equal(fs.existsSync(path.join(state,'preflight.json')),false);
    }
    write('prior/UE/1_fixture.sources.json',{entries:[{...eu,requestedUrl:'invalid-url'}]});
    assert.deepEqual(await publicPreflight(state,cache,range,async()=>assert.fail('invalid evidence requires a full audit')),
      {status:'UNKNOWN',checked:0});
    assert.equal(fs.existsSync(path.join(state,'preflight.json')),false);
    write('prior/UE/1_fixture.sources.json',{entries:[eu]});
    const changed=await publicPreflight(state,cache,range,async(url,options)=>url===imageUrl?new Response('changed'):revalidate(url,options));
    assert.equal(changed?.status,'UNKNOWN');
    const redirected=await publicPreflight(state,cache,range,async(url,options)=>url===imageUrl
      ?new Response(null,{status:302,headers:{Location:'https://eur-lex.europa.eu/image.jpg'}}):revalidate(url,options));
    assert.equal(redirected?.status,'UNKNOWN');
    write('prior/UE/IMAGE_INDEX.json',{...imageIndex,sources:[{...source,resolution:{language:'FR'}}]});
    assert.equal(await publicPreflight(state,cache,range,async()=>assert.fail('fallback must trigger the full audit')),undefined);
    assert.equal(fs.existsSync(path.join(state,'preflight.json')),false);

    const alternate=await seed('direct-image','https://publications.europa.eu/fr/image.jpg','image/jpeg');
    const documentUrl='https://publications.europa.eu/fr/document.html';
    const headers={Accept:'application/xhtml+xml,text/html;q=0.9','Accept-Language':'fra'};
    const document=await fetchSourceFile(documentUrl,headers,{cacheDir:cache,fetcher:async()=>new Response('translated XHTML',{headers:{ETag:'"prior"'}})});
    const resolution={language:'FR',sourceSha256:document.sha256,sourceRequest:{url:documentUrl,headers},attempts:[
      {url:source.requestUrl,outcome:'UNAVAILABLE',language:'EN',reason:'Source HTTP 404',httpStatus:404},
      {url:alternate.requestedUrl,outcome:'AVAILABLE',language:'FR'}
    ]};
    write('prior/UE/IMAGE_INDEX.json',{...imageIndex,sources:[{...source,sha256:alternate.sha256,resolution}]});
    const fallback:typeof fetch=async(url,options)=>{
      if(url===imageUrl)return new Response(null,{status:404});
      if(url===documentUrl)assert.equal(new Headers(options?.headers).get('accept-language'),'fra');
      return revalidate(url,options);
    };
    assert.deepEqual(await publicPreflight(state,cache,range,fallback),{status:'NO_CHANGE',checked:7});
    fs.unlinkSync(path.join(state,'preflight.json'));
    assert.equal((await publicPreflight(state,cache,range,async(url,options)=>url===imageUrl
      ?new Response('now available'):fallback(url,options)))?.status,'CHANGED');
    assert.equal((await publicPreflight(state,cache,range,async(url,options)=>url===alternate.requestedUrl
      ?new Response('updated French image'):fallback(url,options)))?.status,'UNKNOWN');
    assert.equal((await publicPreflight(state,cache,range,async(url,options)=>url===imageUrl
      ?new Response(null,{status:503}):fallback(url,options)))?.status,'UNKNOWN');
    fs.unlinkSync(sourceBlob(cache,document.sha256!));
    assert.equal((await publicPreflight(state,cache,range,async()=>assert.fail('missing fallback document proof must block requests')))?.status,'UNKNOWN');
  }finally{fs.rmSync(state,{recursive:true,force:true});}
});
