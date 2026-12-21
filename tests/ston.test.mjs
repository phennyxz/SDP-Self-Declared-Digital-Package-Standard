import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {readVerifiedSDP} from '../tools/verify-sdp.mjs';
import {verifySton,checkStonProfile} from '../tools/verify-ston.mjs';
const build=()=>{execFileSync(process.execPath,['tools/build-example.mjs','ston']);return readFileSync('examples/minimal.ston')};
const bytes=build();
const fixture=()=>readVerifiedSDP(bytes);
const config=m=>m.profiles[0].config;
test('minimum STON is Core-valid and profile-valid, not musical validation',()=>{
 const r=verifySton(bytes);assert.equal(r.structure,'valid');assert.equal(r.signature,'absent');assert.equal(r.music,'not-validated');assert.equal(r.resourceCount,0);
});
test('damaged ZIP is rejected',()=>assert.throws(()=>verifySton(bytes.subarray(0,bytes.length-3))));
for(const [name,change] of [
 ['missing profile',(m,f)=>m.profiles=[]],
 ['duplicate profile',(m,f)=>m.profiles.push(m.profiles[0])],
 ['wrong kind',(m,f)=>m.kind='document'],
 ['missing entry',(m,f)=>config(m).entry='payload/missing.scripton'],
 ['invalid revision',(m,f)=>config(m).languageRevision='main'],
 ['unknown config',(m,f)=>config(m).bpm=120],
 ['undeclared asset',(m,f)=>f.set('payload/sample.wav',Buffer.from('fixture'))],
 ['outside payload',(m,f)=>f.set('extra.txt',Buffer.from('fixture'))],
 ['entry as resource',(m,f)=>config(m).resources=[{path:config(m).entry,role:'attachment',mediaType:'text/plain'}]],
 ['invalid resource role',(m,f)=>{f.set('payload/sample.wav',Buffer.from('fixture'));config(m).resources=[{path:'payload/sample.wav',role:'execute',mediaType:'audio/wav'}]}],
 ['bad UTF-8',(m,f)=>f.set(config(m).entry,Buffer.from([255]))],
 ['BOM',(m,f)=>f.set(config(m).entry,Buffer.from([239,187,191,65]))],
 ['empty source',(m,f)=>f.set(config(m).entry,Buffer.from('   '))]
]) test(name,()=>{const {manifest:m,files:f}=fixture();change(m,f);assert.throws(()=>checkStonProfile(m,f))});
test('declared opaque asset accepted at profile layer',()=>{
 const {manifest:m,files:f}=fixture();
 f.set('payload/sample.wav',Buffer.from('fixture'));config(m).resources=[{path:'payload/sample.wav',role:'sample',mediaType:'audio/wav'}];
 assert.equal(checkStonProfile(m,f).resourceCount,1);
});
