import {check} from './verify.mjs';
import assert from 'node:assert/strict';
const {VERSION:v,CHANNEL:c,GH_TOKEN, PUBLISH} = process.env;
assert.match(v,/^\d+\.\d+\.\d+$/);
assert.ok(['stable','beta'].includes(c));
const api='https://api.github.com/repos/jeremy776/DoxaReleases';
async function request(path,method='GET',body,asset=false){
  const r=await fetch(api+path,{method,headers:{Authorization:'Bearer '+GH_TOKEN,
    Accept:asset?(path.startsWith('/contents/')?'application/vnd.github.raw+json':'application/octet-stream'):'application/vnd.github+json',
    'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
  if(!r.ok) throw Error(method+' '+path+' '+r.status);
  return asset?Buffer.from(await r.arrayBuffer()):r.json();
}
const releases=await request('/releases?per_page=100');
const r=releases.find(x=>x.tag_name==='v'+v);
assert.ok(r,'Missing draft');
assert.equal(r.prerelease,c==='beta');
const file='DoxaView-Setup-'+v+'.exe';
const feed=c+'.json';
assert.deepEqual(r.assets.map(x=>x.name).sort(),[file,file+'.sha256',feed].sort());
async function asset(name,max=4096){
  const a=r.assets.find(x=>x.name===name);
  assert.ok(a.size>0 && a.size<=max && a.state==='uploaded');
  return request('/releases/assets/'+a.id,'GET',undefined,true);
}
const manifest=JSON.parse(await asset(feed));
check(manifest,c,v,await asset(file,67108864));
assert.equal(String(await asset(file+'.sha256')).trim(),manifest.sha256+'  '+file);
const items=await request('/contents/');
const old=items.find(f=>f.name===feed);
if(old){
  const prior=JSON.parse(await request('/contents/'+feed,'GET',undefined,true));
  check(prior,c,prior.version);
  const p=prior.version.split('.').map(Number);
  const diff=v.split('.').map((s,i)=>Number(s)-p[i]).find(n=>n!==0);
  if(!diff && prior.sha256===manifest.sha256 && !r.draft){console.log('Already published');process.exit(0)}
  assert.ok(diff>0,'Channel must advance');
}
console.log('Verified',file,c);
if(PUBLISH==='true'){
  if(r.draft)await request('/releases/'+r.id,'PATCH',{draft:false,make_latest:c==='stable'?'true':'false'});
  await request('/contents/'+feed,'PUT',{message:'Release '+c+' v'+v,sha:old?.sha,
    content:Buffer.from(JSON.stringify(manifest,null,2)+'\n').toString('base64')});
  console.log('Published',v);
}

