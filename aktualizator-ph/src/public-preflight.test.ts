import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fetchSourceFile,sourceBlob} from './source-cache.js';
import {publicPreflight,verifyUnchangedSources} from './public-preflight.js';

test('preflight requires a verified prior blob and handles 304, changed response and remote failure',async()=>{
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
    assert.equal((await verifyUnchangedSources([request],cache,async()=>new Response('new content'))).status,'CHANGED');
    assert.equal((await verifyUnchangedSources([request],cache,async()=>new Response(null,{status:503}))).status,'UNKNOWN');
    fs.writeFileSync(sourceBlob(cache,body.sha256!),Buffer.from('changed'));
    let contacted=false;
    assert.equal((await verifyUnchangedSources([request],cache,async()=>{contacted=true;return new Response(null,{status:304});})).status,'UNKNOWN');
    assert.equal(contacted,false);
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
      {...request,verificationRequest:{headers:{...headers,Authorization:'unapproved'}}}
    ])await assert.rejects(verifyUnchangedSources([invalid],cache),/Unverifiable prior source request/);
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
    const eu=await seed('CELLAR-SPARQL','https://publications.europa.eu/sparql','application/sparql-results+json');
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
      assert.equal(new Headers(options?.headers).get('if-none-match'),'"prior"');
      if(url===imageUrl)assert.equal(new Headers(options?.headers).get('accept'),'image/jpeg');
      return new Response(null,{status:304});
    };
    assert.deepEqual(await publicPreflight(state,cache,range,revalidate),{status:'NO_CHANGE',checked:5});
    fs.unlinkSync(path.join(state,'preflight.json'));
    const changed=await publicPreflight(state,cache,range,async(url,options)=>url===imageUrl?new Response('changed'):revalidate(url,options));
    assert.equal(changed?.status,'CHANGED');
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
      ?new Response('updated French image'):fallback(url,options)))?.status,'CHANGED');
    assert.equal((await publicPreflight(state,cache,range,async(url,options)=>url===imageUrl
      ?new Response(null,{status:503}):fallback(url,options)))?.status,'UNKNOWN');
    fs.unlinkSync(sourceBlob(cache,document.sha256!));
    assert.equal((await publicPreflight(state,cache,range,async()=>assert.fail('missing fallback document proof must block requests')))?.status,'UNKNOWN');
  }finally{fs.rmSync(state,{recursive:true,force:true});}
});
