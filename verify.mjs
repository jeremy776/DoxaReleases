import { createHash, verify, createPublicKey } from 'node:crypto';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const xml = readFileSync(new URL('./publisher.xml', import.meta.url),'utf8');
const key = createPublicKey({ format:'jwk',key:{
  kty:'RSA', e:'AQAB', n: Buffer.from(xml.match(/<Modulus>(.*?)<\/Modulus>/)[1],'base64').toString('base64url')
}});
export function check(m, channel, version, bytes) {
  assert.match(version,/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
  assert.ok(['stable','beta'].includes(channel));
  assert.equal(m.channel,channel);
  assert.equal(m.version,version);
  assert.ok(Number.isSafeInteger(m.size) && m.size>0 && m.size<=67108864);
  assert.match(m.sha256,/^[0-9A-F]{64}$/);
  const text=['DoxaView',channel,version,m.size,m.sha256].join('|');
  assert.ok(verify('sha256',Buffer.from(text),key,Buffer.from(m.signature,'base64')),'Invalid signature');
  if(bytes){
    assert.equal(bytes.length,m.size);
    assert.equal(createHash('sha256').update(bytes).digest('hex').toUpperCase(),m.sha256);
  }
}

