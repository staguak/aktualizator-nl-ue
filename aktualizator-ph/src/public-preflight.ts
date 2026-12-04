import fs from 'node:fs';
import path from 'node:path';
import {runPool} from './concurrency.js';
import {fetchSourceFile,hasVerifiedSourceValidator,sourceVerificationHeadersAllowed,SourceHttpError} from './source-cache.js';
import {sourceAuditMode} from './source-audit.js';
import {operationMetrics} from './operation-metrics.js';
import {officialImageRequest} from './official-image-source.js';
import type {LegalImageIndex} from './legal-images.js';
import {decodeEmbeddedImage} from './eu-assets.js';
import {svgDerivative} from './svg-image-source.js';
import {hash} from './release-store.js';
import type {SvgDerivation} from './image-retrieval.js';
import {validImageDocumentRequest} from './image-retrieval.js';

const hosts=['publications.europa.eu','eur-lex.europa.eu','repository.officiele-overheidspublicaties.nl','zoekservice.overheid.nl'];
const sruHost='zoekservice.overheid.nl';
const maxSruCatalogBytes=4_000_000;
const maxCellarCatalogBytes=16_000_000;
const cellarCatalogKinds=new Set(['CELLAR-SPARQL','CELLAR-WEMI-index','CELLAR-WEMI-empty-index','CELLAR-case-catalog']);
type Result={status:'NO_CHANGE'|'CHANGED'|'UNKNOWN';checked:number};
interface ObservedRequest {requestedUrl:string;sha256:string;kind:string;responseUrl?:string;verificationRequest?:{headers:Record<string,string>}|null}
class SourceChanged extends Error {}

function requestIdentity(entry:ObservedRequest):string|undefined{
  if(!URL.canParse(entry.requestedUrl))return;
  const url=new URL(entry.requestedUrl),headers=entry.verificationRequest?.headers;
  if(url.protocol!=='https:'||!hosts.includes(url.hostname)||url.username||url.password||url.port||
    !headers||!Object.keys(headers).length||!sourceVerificationHeadersAllowed(url,headers)||
    !/^[a-f0-9]{64}$/.test(entry.sha256))return;
  return JSON.stringify([url.href,Object.entries(headers).sort(([a],[b])=>a.localeCompare(b,'en'))]);
}

function catalogByteLimit(entry:ObservedRequest):number|undefined{
  const url=new URL(entry.requestedUrl);
  if(entry.kind==='SRU-2.0'&&url.hostname===sruHost&&url.pathname==='/sru/Search'&&
    url.searchParams.get('operation')==='searchRetrieve'&&url.searchParams.get('version')==='2.0'&&
    url.searchParams.get('x-connection')==='BWB')return maxSruCatalogBytes;
  if(cellarCatalogKinds.has(entry.kind)&&url.hostname==='publications.europa.eu'&&url.pathname==='/webapi/rdf/sparql'&&
    url.searchParams.getAll('query').length===1&&url.searchParams.get('query')?.trim()&&
    url.searchParams.getAll('format').length===1&&url.searchParams.get('format')==='application/sparql-results+json')
    return maxCellarCatalogBytes;
}

async function retryCellarXhtml(fetcher:typeof fetch,url:Parameters<typeof fetch>[0],options:RequestInit|undefined,
  response:Response):Promise<Response|undefined>{
  if(typeof url!=='string')return;
  const target=new URL(url);
  if(target.origin!=='https://publications.europa.eu'||!target.pathname.startsWith('/resource/cellar/'))return;
  const headers=new Headers(options?.headers),weakTag=headers.get('if-none-match'),date=headers.get('if-modified-since');
  if(!weakTag||!/^W\/"Con-\d{17}"$/.test(weakTag)||!date||!Number.isFinite(Date.parse(date))||
    response.headers.get('etag')!==weakTag||response.headers.get('last-modified')!==date)return;
  // CELLAR can return a weak tag with 200 but honors the same tag without
  // the weak prefix. Require the strong tag and the original date on 304.
  const strongTag=weakTag.slice(2);
  headers.set('If-None-Match',strongTag);
  operationMetrics.add('sourceRequests');
  const retried=await fetcher(url,{...options,headers});
  if(retried.status===304&&retried.headers.get('etag')===strongTag&&retried.headers.get('last-modified')===date)return retried;
  await retried.body?.cancel();
}

export async function verifyUnchangedSources(requests:ObservedRequest[],cache:string,fetcher:typeof fetch=fetch):Promise<Result>{
  if(!requests.length)return {status:'UNKNOWN',checked:0};
  const unique=new Map<string,ObservedRequest>();
  for(const request of requests){
    const key=requestIdentity(request);
    if(key===undefined)return {status:'UNKNOWN',checked:0};
    const previous=unique.get(key);
    if(previous&&(previous.sha256!==request.sha256||previous.kind!==request.kind||previous.responseUrl&&request.responseUrl&&previous.responseUrl!==request.responseUrl))return {status:'UNKNOWN',checked:0};
    if(!previous?.responseUrl)unique.set(key,request);
  }
  const entries=[...unique.values()].map(entry=>({entry,catalogLimit:catalogByteLimit(entry)}));
  if(entries.some(({entry,catalogLimit})=>!catalogLimit&&!hasVerifiedSourceValidator(cache,entry.requestedUrl,entry.verificationRequest!.headers,entry.sha256)))
    return {status:'UNKNOWN',checked:0};
  let checked=0,changed=false,unknown=false;
  await runPool(entries,4,async({entry,catalogLimit})=>{
    if(changed||unknown)return;
    try{
      const allowedHosts=catalogLimit||entry.kind==='direct-image'?[new URL(entry.requestedUrl).hostname]:hosts;
      const source=await fetchSourceFile(entry.requestedUrl,entry.verificationRequest!.headers,{
        cacheDir:cache,allowedHosts,timeoutMs:15_000,maxBytes:catalogLimit,
        fetcher:async(url,options)=>{
          const response=await fetcher(url,options);
          if(response.status===200&&!catalogLimit){
            await response.body?.cancel();
            if(entry.kind==='CELLAR-XHTML'){
              const retried=await retryCellarXhtml(fetcher,url,options,response);
              if(retried)return retried;
            }
            throw new Error('Conditional request returned a full source body.');
          }
          return response;
        }
      });
      const downloadedCatalog=catalogLimit!==undefined&&source.observation?.status===200;
      if(entry.responseUrl&&entry.responseUrl!==source.url)unknown=true;
      else if(downloadedCatalog&&source.sha256!==entry.sha256)changed=true;
      else if(source.sha256!==entry.sha256||!downloadedCatalog&&source.observation?.status!==304)unknown=true;
      else checked++;
    }catch{unknown=true;}
  });
  return {status:unknown?'UNKNOWN':changed?'CHANGED':'NO_CHANGE',checked};
}

function collectSvgRequests(requests:ObservedRequest[],requestedUrl:string,responseUrl:string,sha256:string,proof?:SvgDerivation){
  const digest=proof?.originalSha256??sha256;
  const embedded=decodeEmbeddedImage(requestedUrl);
  if(embedded){
    if(hash(Buffer.from(embedded.bytes))!==digest)throw new Error('Embedded SVG resource digest mismatch.');
  }else{
    const {url,headers}=officialImageRequest(requestedUrl);
    requests.push({requestedUrl:url,responseUrl,sha256:digest,kind:'direct-image',verificationRequest:{headers}});
  }
  for(const child of proof?.resources??[]){
    collectSvgRequests(requests,child.requestUrl,child.responseUrl,child.sha256,child.derivation);
  }
}

function imageRequests(index:LegalImageIndex){
  if(index.profile!=='legal-images-v2'||!Array.isArray(index.sources)||index.unavailableImages?.length)return;
  const requests:ObservedRequest[]=[];
  const missing=new Set<string>();
  for(const source of index.sources){
    try{
      let selected=source.requestUrl;
      if(source.resolution){
        const {attempts,sourceRequest,language,sourceSha256}=source.resolution;
        if(!sourceRequest||!validImageDocumentRequest(sourceRequest,language)||!/^[a-f0-9]{64}$/.test(sourceSha256)||
          attempts.length!==2||attempts[0].url!==source.requestUrl||attempts[0].httpStatus!==404||
          attempts[0].outcome!=='UNAVAILABLE'||attempts[0].reason!=='Source HTTP 404'||
          attempts[1].outcome!=='AVAILABLE'||attempts[1].language!==language)return;
        const original=officialImageRequest(source.requestUrl);
        if(!hosts.includes(original.host))return;
        missing.add(original.url);
        selected=attempts[1].url;
        requests.push({requestedUrl:sourceRequest.url,sha256:sourceSha256,kind:'CELLAR-XHTML',verificationRequest:{headers:sourceRequest.headers}});
      }
      if(source.derivation){
        if(source.derivation.requestUrl!==selected||source.derivation.responseUrl!==source.responseUrl||
          hash(svgDerivative(source.derivation))!==source.sha256)return;
        collectSvgRequests(requests,selected,source.responseUrl,source.sha256,source.derivation);
        continue;
      }
      const {url,headers,host}=officialImageRequest(selected);
      if(!hosts.includes(host)||!/^[a-f0-9]{64}$/.test(source.sha256))return;
      requests.push({requestedUrl:url,sha256:source.sha256,kind:'direct-image',verificationRequest:{headers}});
    }catch{return;}
  }
  return {requests,missing};
}

async function verifyMissingImages(missing:Set<string>,cache:string,fetcher:typeof fetch):Promise<Result>{
  let checked=0,changed=false,unknown=false;
  await runPool([...missing],4,async value=>{
    if(changed||unknown)return;
    const {url,headers,host}=officialImageRequest(value);
    try{
      await fetchSourceFile(url,headers,{cacheDir:cache,allowedHosts:[host],timeoutMs:15_000,
        fetcher:async(url,options)=>{
          const response=await fetcher(url,options);
          if(response.status===200||response.status===304){
            await response.body?.cancel();
            throw new SourceChanged();
          }
          return response;
        }});
      unknown=true;
    }catch(error){
      if(error instanceof SourceHttpError&&error.status===404)checked++;
      else if(error instanceof SourceChanged)changed=true;
      else unknown=true;
    }
  });
  return {status:unknown?'UNKNOWN':changed?'CHANGED':'NO_CHANGE',checked};
}

export async function publicPreflight(state:string,cache:string,range:{rangeFrom:string;rangeTo:string;observedOn:string},fetcher:typeof fetch=fetch){
  if(sourceAuditMode()!=='conditional'||!fs.existsSync(path.join(state,'request.json')))return;
  const read=(name:string)=>JSON.parse(fs.readFileSync(path.join(state,name),'utf8'));
  const request=read('request.json');
  if(request.initialize||request.forceBuild||!request.previousSha||!['prior','prior/AKTUALNE'].includes(request.priorDirectory))return;
  const previous=read('previous-publication.json');
  // Across a calendar boundary, a known legal date may change status even
  // when every network entity remains byte-identical.
  if(!['public-nl-eu-corpus-v2','public-nl-eu-layers-v1'].includes(previous.profile)||previous.rangeTo!==range.rangeTo||range.rangeTo!==range.observedOn||
    previous.rangeFrom!==range.rangeFrom||previous.executionSha256!==request.executionSha256||
    previous.configurationSha256!==request.configSha256)return;
  const entries:ObservedRequest[]=[];
  const missing=new Set<string>();
  for(const module of ['NL','UE']){
    const manifest=read(`${request.priorDirectory}/${module}/manifest.json`);
    if(manifest.imagePackage){
      // The prior publication's inventory verifies the index before preflight.
      // Embedded bytes are covered by the original document's source receipt.
      const images=imageRequests(read(`${request.priorDirectory}/${module}/IMAGE_INDEX.json`));
      if(!images)return;
      entries.push(...images.requests);
      for(const url of images.missing)missing.add(url);
    }
    for(const act of manifest.acts){
      const name=act.sourceArchive?.name;
      if(typeof name!=='string'||!/^\d+_[A-Za-z0-9_.-]+\.sources\.json$/.test(name))return;
      const catalog=read(`${request.priorDirectory}/${module}/${name}`);
      const observed:ObservedRequest[]=catalog.entries;
      if(observed.some(entry=>entry.verificationRequest===null)||
        !(module==='NL'?['SRU-2.0','BWB-WTI','BWB-Toestand']:['CELLAR-SPARQL']).every(kind=>
          observed.some(entry=>entry.kind===kind&&entry.verificationRequest)))return;
      entries.push(...observed.filter(entry=>entry.verificationRequest));
    }
  }
  if(entries.some(entry=>missing.has(entry.requestedUrl)))return {status:'UNKNOWN',checked:0};
  const result=await verifyUnchangedSources(entries,cache,fetcher);
  if(result.status==='NO_CHANGE'){
    const absent=await verifyMissingImages(missing,cache,fetcher);
    result.status=absent.status;
    result.checked+=absent.checked;
  }
  if(result.status==='NO_CHANGE')fs.writeFileSync(path.join(state,'preflight.json'),JSON.stringify({
    ...result,previousSha:request.previousSha,rangeTo:range.rangeTo,executionSha256:request.executionSha256,
    configurationSha256:request.configSha256
  })+'\n',{flag:'wx'});
  return result;
}
