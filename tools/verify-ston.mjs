import {readFileSync} from 'node:fs';
import {readVerifiedSDP} from './verify-sdp.mjs';
const fail = message => { throw Error('STON: '+message); };
const text = v => typeof v === 'string' && v.trim().length > 0;
const roles = new Set(['instrument','sample','lyrics','metadata','render','project','attachment']);
const controls = new Set(['sdp.json','integrity.json','signature.json']);
const exact = (o,required,allowed=required) => o && typeof o==='object' && !Array.isArray(o) &&
  required.every(k=>Object.hasOwn(o,k)) && Object.keys(o).every(k=>allowed.includes(k));
// Assumes Core verification has already succeeded. Does not parse Scripton.
export function checkStonProfile(manifest, files) {
  const matches = (manifest.profiles??[]).filter(p=>p.id==='org.scripton.ston');
  if(manifest.kind!=='music'||matches.length!==1) fail('missing or duplicate musical profile');
  const {version,config:c}=matches[0];
  if(version!=='0.1') fail('unsupported profile version');
  if(!exact(c,['entry','languageVersion','languageRevision'],['entry','languageVersion','languageRevision','resources'])) fail('invalid config');
  const payload = path => text(path)&&path.startsWith('payload/')&&files.has(path);
  if(!payload(c.entry)||!c.entry.endsWith('.scripton')) fail('invalid entry');
  if(!text(c.languageVersion)||typeof c.languageRevision!=='string'||!/^[0-9a-f]{40}$/.test(c.languageRevision)) fail('invalid language revision');
  const b=files.get(c.entry);
  if(!b.length||(b[0]===0xef&&b[1]===0xbb&&b[2]===0xbf)) fail('empty entry or BOM');
  if(!new TextDecoder('utf-8',{fatal:true}).decode(b).trim()) fail('empty entry');
  const resources = Object.hasOwn(c,'resources')?c.resources:[];
  if(!Array.isArray(resources)) fail('invalid resources');
  const declared=new Set([c.entry]);
  for(const r of resources) {
    if(!exact(r,['path','role','mediaType'])||!payload(r.path)||declared.has(r.path)||!roles.has(r.role)||!text(r.mediaType)) fail('invalid resource');
    declared.add(r.path);
  }
  for(const path of files.keys()) if(!controls.has(path)&&!declared.has(path)) fail('undeclared payload: '+path);
  return {profile:'org.scripton.ston',profileVersion:version,languageVersion:c.languageVersion,languageRevision:c.languageRevision,entry:c.entry,resourceCount:resources.length,music:'not-validated'};
}
export function verifySton(bytes, keyPem) {
  const {manifest,files,result}=readVerifiedSDP(bytes,keyPem);
  return {...result,...checkStonProfile(manifest,files)};
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href) {
  try {
    const index=process.argv.indexOf('--public-key');
    console.log(JSON.stringify(verifySton(readFileSync(process.argv[2]),index>=0?readFileSync(process.argv[index+1],'utf8'):undefined),null,2));
  } catch(e) { console.error(e.message); process.exitCode=1; }
}
