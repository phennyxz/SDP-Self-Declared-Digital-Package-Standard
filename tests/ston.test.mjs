import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {readVerifiedSDP} from '../tools/verify-sdp.mjs';
import {verifySton,checkStonProfile} from '../tools/verify-ston.mjs';
execFileSync(process.execPath,['tools/build-example.mjs','ston']);
const bytes=readFileSync('examples/minimal.ston');
const fixture=()=>readVerifiedSDP(bytes);
const config=m=>m.profiles[0].config;
function editProject(m,f,fn) {
 const p=JSON.parse(f.get(config(m).project));fn(p);f.set(config(m).project,Buffer.from(JSON.stringify(p)));
}
test('multitrack STON archive, two sources, shared instrument and fractional offset',()=>{
 const r=verifySton(bytes);assert.equal(r.structure,'valid');assert.equal(r.signature,'absent');assert.equal(r.music,'not-validated');assert.equal(r.trackCount,2);assert.equal(r.sourceCount,2);assert.equal(r.resourceCount,1);
});
test('single track, no instrument or master',()=>{
 const {manifest:m,files:f}=fixture(), c=config(m);
 editProject(m,f,p=>{f.delete(p.tracks[1].source);p.tracks=p.tracks.slice(0,1);delete p.tracks[0].instrument;delete p.master});
 f.delete(c.resources[0].path);delete c.resources;
 assert.equal(checkStonProfile(m,f).trackCount,1);
});
test('reuse one source for independent tracks',()=>{
 const {manifest:m,files:f}=fixture();
 editProject(m,f,p=>{f.delete(p.tracks[1].source);p.tracks[1].source=p.tracks[0].source});
 assert.equal(checkStonProfile(m,f).sourceCount,1);
});
test('damaged ZIP rejected',()=>assert.throws(()=>verifySton(bytes.subarray(0,bytes.length-3))));
for(const [name,change] of [
 ['missing profile',(m,f)=>m.profiles=[]],
 ['duplicate profile',(m,f)=>m.profiles.push(m.profiles[0])],
 ['wrong kind',(m,f)=>m.kind='document'],
 ['old entry config',(m,f)=>{config(m).entry='payload/composicao.scripton';delete config(m).project}],
 ['missing project',(m,f)=>config(m).project='payload/missing.json'],
 ['invalid revision',(m,f)=>config(m).languageRevision='main'],
 ['unknown config',(m,f)=>config(m).bpm=120],
 ['undeclared asset',(m,f)=>f.set('payload/sample.wav',Buffer.from('fixture'))],
 ['outside payload',(m,f)=>f.set('extra.txt',Buffer.from('fixture'))],
 ['project as resource',(m,f)=>config(m).resources.push({path:config(m).project,role:'attachment',mediaType:'text/plain'})],
 ['duplicate resource',(m,f)=>config(m).resources.push(config(m).resources[0])],
 ['invalid resource role',(m,f)=>config(m).resources[0].role='execute'],
 ['empty tracks',(m,f)=>editProject(m,f,p=>p.tracks=[])],
 ['duplicate ID',(m,f)=>editProject(m,f,p=>p.tracks[1].id=p.tracks[0].id)],
 ['missing source',(m,f)=>editProject(m,f,p=>p.tracks[0].source='payload/missing.scripton')],
 ['negative offset',(m,f)=>editProject(m,f,p=>p.tracks[0].offset='-1')],
 ['zero denominator',(m,f)=>editProject(m,f,p=>p.tracks[0].offset='1/0')],
 ['float offset',(m,f)=>editProject(m,f,p=>p.tracks[0].offset=0.5)],
 ['bad gain',(m,f)=>editProject(m,f,p=>p.tracks[0].mix.gain=-1)],
 ['bad master pan',(m,f)=>editProject(m,f,p=>p.master.pan=2)],
 ['bad mute',(m,f)=>editProject(m,f,p=>p.master.mute='false')],
 ['wrong instrument',(m,f)=>editProject(m,f,p=>p.tracks[0].instrument='payload/missing.json')],
 ['missing attachment',(m,f)=>editProject(m,f,p=>p.tracks[0].attachments=['payload/missing.json'])],
 ['bad UTF-8',(m,f)=>f.set('payload/composicao.scripton',Buffer.from([255]))],
 ['BOM',(m,f)=>f.set('payload/composicao.scripton',Buffer.from([239,187,191,65]))],
 ['empty source',(m,f)=>f.set('payload/composicao.scripton',Buffer.from('   '))]
]) test(name,()=>{const {manifest:m,files:f}=fixture();change(m,f);assert.throws(()=>checkStonProfile(m,f))});
test('declared opaque asset attached to a track',()=>{
 const {manifest:m,files:f}=fixture(), path='payload/sample.wav';
 f.set(path,Buffer.from('fixture'));config(m).resources.push({path,role:'sample',mediaType:'audio/wav'});
 editProject(m,f,p=>p.tracks[0].attachments=[path]);
 assert.equal(checkStonProfile(m,f).resourceCount,2);
});
