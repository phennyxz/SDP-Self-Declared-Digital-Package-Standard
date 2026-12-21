import {readFileSync} from 'node:fs';
import {readVerifiedSDP} from './verify-sdp.mjs';
const fail = message => { throw Error('STON: '+message); };
const text = v => typeof v === 'string' && v.trim().length > 0;
const roles = new Set(['instrument','sample','lyrics','metadata','render','project','attachment']);
const controls = new Set(['sdp.json','integrity.json','signature.json']);
const exact = (o,required,allowed=required) => o && typeof o==='object' && !Array.isArray(o) &&
  required.every(k=>Object.hasOwn(o,k)) && Object.keys(o).every(k=>allowed.includes(k));
const nonemptyUTF8 = b => {
  if(!b.length||(b[0]===0xef&&b[1]===0xbb&&b[2]===0xbf)) fail('empty file or BOM');
  const value=new TextDecoder('utf-8',{fatal:true}).decode(b);
  if(!value.trim()) fail('empty file');
  return value;
};
const offset = s => typeof s==='string' && /^(?:0|[1-9][0-9]*)(?:\/[1-9][0-9]*)?$/.test(s);
function checkMix(m) {
  if(!exact(m,[],['gain','pan','mute'])) fail('invalid mix');
  if(Object.hasOwn(m,'gain')&&(!Number.isFinite(m.gain)||m.gain<0)) fail('invalid gain');
  if(Object.hasOwn(m,'pan')&&(!Number.isFinite(m.pan)||m.pan < -1||m.pan > 1)) fail('invalid pan');
  if(Object.hasOwn(m,'mute')&&typeof m.mute!=='boolean') fail('invalid mute');
}
// Assumes Core verification has already succeeded. Does not parse Scripton.
// Duplicate JSON keys are a documented reference-verifier limitation.
export function checkStonProfile(manifest, files) {
  const matches = (manifest.profiles??[]).filter(p=>p.id==='org.scripton.ston');
  if(manifest.kind!=='music'||matches.length!==1) fail('missing or duplicate musical profile');
  const {version,config:c}=matches[0];
  if(version!=='0.1') fail('unsupported profile version');
  if(!exact(c,['project','languageVersion','languageRevision'],['project','languageVersion','languageRevision','resources'])) fail('invalid config');
  const payload = path => text(path)&&path.startsWith('payload/')&&files.has(path);
  if(!payload(c.project)||!c.project.endsWith('.json')) fail('invalid project path');
  if(!text(c.languageVersion)||typeof c.languageRevision!=='string'||!/^[0-9a-f]{40}$/.test(c.languageRevision)) fail('invalid language revision');
  const project=JSON.parse(nonemptyUTF8(files.get(c.project)));
  if(!exact(project,['tracks'],['tracks','master'])||!Array.isArray(project.tracks)||!project.tracks.length) fail('invalid project');
  if(Object.hasOwn(project,'master')) checkMix(project.master);
  const declared=new Set([c.project]), sources=new Set(), ids=new Set();
  for(const t of project.tracks) {
    if(!exact(t,['id','name','source','offset'],['id','name','source','offset','instrument','attachments','mix'])||
       typeof t.id!=='string'||!/^[a-z0-9][a-z0-9_-]*$/.test(t.id)||ids.has(t.id)||!text(t.name)||!offset(t.offset)) fail('invalid track');
    ids.add(t.id);
    if(!payload(t.source)||!t.source.endsWith('.scripton')) fail('invalid source');
    if(!sources.has(t.source)) nonemptyUTF8(files.get(t.source));
    sources.add(t.source);declared.add(t.source);
    if(Object.hasOwn(t,'mix')) checkMix(t.mix);
  }
  const resources = Object.hasOwn(c,'resources')?c.resources:[];
  if(!Array.isArray(resources)) fail('invalid resources');
  const rolesByPath=new Map();
  for(const r of resources) {
    if(!exact(r,['path','role','mediaType'])||!payload(r.path)||declared.has(r.path)||!roles.has(r.role)||!text(r.mediaType)) fail('invalid resource');
    declared.add(r.path);rolesByPath.set(r.path,r.role);
  }
  for(const t of project.tracks) {
    if(Object.hasOwn(t,'instrument')&&rolesByPath.get(t.instrument)!=='instrument') fail('invalid instrument binding');
    if(Object.hasOwn(t,'attachments')&&(!Array.isArray(t.attachments)||new Set(t.attachments).size!==t.attachments.length||t.attachments.some(p=>!rolesByPath.has(p)))) fail('invalid attachments');
  }
  for(const path of files.keys()) if(!controls.has(path)&&!declared.has(path)) fail('undeclared payload: '+path);
  return {profile:'org.scripton.ston',profileVersion:version,languageVersion:c.languageVersion,languageRevision:c.languageRevision,project:c.project,trackCount:project.tracks.length,sourceCount:sources.size,resourceCount:resources.length,music:'not-validated'};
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
