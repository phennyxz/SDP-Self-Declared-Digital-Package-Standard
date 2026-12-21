import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const hash = b => createHash('sha256').update(b).digest('hex');
const ston = process.argv[2] === 'ston';
if (process.argv[2] && !ston) throw Error('Usage: node tools/build-example.mjs [ston]');
const source = ston ? 'examples/ston' : 'examples/minimal';
const target = ston ? 'examples/minimal.ston' : 'examples/minimal.sdp';
const files = [];
function collect(dir, prefix = '') {
  for (const entry of readdirSync(dir, {withFileTypes:true})) {
    const path = prefix + entry.name;
    if (entry.isDirectory()) collect(dir+'/'+entry.name, path+'/');
    else if (entry.isFile()) files.push([path, readFileSync(dir+'/'+entry.name)]);
    else throw Error('Unsupported source entry: '+path);
  }
}
collect(source);
files.sort(([a],[b])=>Buffer.compare(Buffer.from(a),Buffer.from(b)));
const integrity = Buffer.from(JSON.stringify({sdpVersion:'0.1',algorithm:'sha256',files:files.map(([path,b])=>({path,size:b.length,sha256:hash(b)}))},null,2)+'\n');
files.push(['integrity.json',integrity]);
const out=[]; const locals=[]; const central=[];
function push16(a,n){a.push(n&255,(n>>>8)&255)}
function push32(a,n){push16(a,n&65535);push16(a,n>>>16)}
function crc32(buf){let c=0xffffffff;for(const b of buf){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
let offset=0;
for(const [path,b] of files){const name=Buffer.from(path);const crc=crc32(b);
const l=[];push32(l,0x04034b50);push16(l,20);push16(l,0x0800);push16(l,0);push16(l,0);push16(l,0);push32(l,crc);push32(l,b.length);push32(l,b.length);push16(l,name.length);push16(l,0);
locals.push(Buffer.from(l),name,b);
const c=[];push32(c,0x02014b50);push16(c,0x0314);push16(c,20);push16(c,0x0800);push16(c,0);push16(c,0);push16(c,0);push32(c,crc);push32(c,b.length);push32(c,b.length);push16(c,name.length);push16(c,0);push16(c,0);push16(c,0);push16(c,0);push32(c,0x81a40000);push32(c,offset);
central.push(Buffer.from(c),name);offset+=l.length+name.length+b.length;
}
const cen=Buffer.concat(central),end=[];push32(end,0x06054b50);push16(end,0);push16(end,0);push16(end,files.length);push16(end,files.length);push32(end,cen.length);push32(end,offset);push16(end,0);
const zip=Buffer.concat([...locals,cen,Buffer.from(end)]);writeFileSync(target,zip);console.log('Generated '+target+' ('+zip.length+' bytes)');
