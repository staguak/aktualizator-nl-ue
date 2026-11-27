import type {LegalManifest} from './legal-structure.js';
import type {EuLanguage} from './eu-language.js';
import {sourceInfrastructureFailure} from './source-cache.js';
import {languageAccept} from './eu-language.js';
export interface ImageContext {document:LegalManifest;sourceLocator:string;kind:string}
export interface ImageAttempt {language:string;url:string;outcome:'UNAVAILABLE'|'AVAILABLE';reason?:string;httpStatus?:404}
interface ImageDocumentRequest {url:string;headers:Record<string,string>}
export interface ImageResolution {language:EuLanguage;documentId:string;version:string;sourceUrl:string;sourceSha256:string;sourceLocator:string;sourceDocumentBase64:string;attempts:ImageAttempt[];sourceRequest?:ImageDocumentRequest}
export function validImageDocumentRequest(request:ImageDocumentRequest,language:EuLanguage):boolean{
  const url=new URL(request.url);
  return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&!url.hash&&
    ['publications.europa.eu','eur-lex.europa.eu'].includes(url.hostname)&&
    request.headers?.Accept==='application/xhtml+xml,text/html;q=0.9'&&
    Object.entries(request.headers).every(([name,value])=>name==='Accept'||name==='Accept-Language'&&value===languageAccept(language));
}
export interface SvgResource {index:number;source:string;requestUrl:string;responseUrl:string;contentType:string;sha256:string;base64:string;derivation?:SvgDerivation}
export interface SvgDerivation {profile:'self-contained-svg-v1';requestUrl:string;responseUrl:string;originalBase64:string;originalSha256:string;resources:SvgResource[]}
export class ImageValidationInfrastructureError extends Error {}
export function imageInfrastructureFailure(error:unknown):boolean{
  return error instanceof ImageValidationInfrastructureError||sourceInfrastructureFailure(error);
}
export class ImageUnavailableError extends Error {
  constructor(readonly attempts:ImageAttempt[]){super('Graphic unavailable after all configured source/language attempts.');}
}
