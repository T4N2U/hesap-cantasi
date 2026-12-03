// Checks every machine-facing tool returns the same figures as the engine/website, plus the MCP and REST handlers.
import assert from 'node:assert/strict';
import { TOOLS, runTool, coerce } from '../lib/tools.js';
import { onRequest as rest } from '../functions/api/v1/[[path]].js';
import { onRequest as mcp } from '../functions/mcp.js';
import { FACTS } from '../lib/facts.js';
import { uaFamily, clientLabel } from '../lib/usage.js';

const SAMPLES = {
  maas_brutten_nete: { brut: 50000 }, maas_netten_brute: { net: 40000 },
  kidem_tazminati: { baslangic: '2020-01-01', bitis: '2026-05-01', brut: 65000 }, ihbar_tazminati: { baslangic: '2020-01-01', bitis: '2026-05-01', brut: 65000 },
  issizlik_maasi: { ortalamaBrut: 60000, primGun: 900 }, fazla_mesai: { brut: 33030, saat: 10 }, bayram_mesaisi: { brut: 45000, gun: 3.5 },
  ikramiye: { brut: 75000, ikramiye: 75000 }, emekli_memur_zammi: { maas: 20000, tur: 'emekli' }, kira_artisi: { kira: 20000 },
  kira_geliri_vergisi: { yillik: 240000 }, kredi_taksit: { tutar: 100000, vade: 12, aylikFaiz: 4 }, mevduat_faizi: { tutar: 100000, yillikFaiz: 40, gun: 32 },
  kdv: { tutar: 1000, oran: 20 }, tapu_harci: { bedel: 3000000 }, emlak_vergisi: { deger: 4000000 }, mtv: { cc: 1598, modelYili: 2023, deger: 450000 }, guncel_oranlar: {}, dogrulanmis_bilgiler: {},
};
for (const t of TOOLS) {
  assert.ok(SAMPLES[t.name], 'sample missing for ' + t.name);
  const r = runTool(t.name, SAMPLES[t.name]);
  assert.ok(!r.error, t.name + ': ' + r.error);
  assert.ok(r.sayfa.startsWith('https://hesapcantasi.com/'), t.name);
}
assert.equal(runTool('maas_brutten_nete', { brut: 50000 }).sonuc.ocakNet, 40207.52);
assert.equal(runTool('mevduat_faizi', { tutar: 100000, yillikFaiz: 40, gun: 32 }).sonuc.net, 2893.15);
assert.equal(runTool('ikramiye', { brut: 75000, ikramiye: 75000 }).sonuc.net, 45968.25);
assert.equal(runTool('mtv', { cc: 1598, modelYili: 2023, deger: 450000 }).sonuc.yillik, 8264);
assert.ok(runTool('kdv', {}).error);
assert.ok(runTool('kredi_taksit', { tutar: 1000, vade: 1e9, aylikFaiz: 3 }).error, 'unbounded vade must be refused');
assert.ok(runTool('kidem_tazminati', { baslangic: 'x', bitis: '2026-01-01', brut: 1 }).error);
assert.ok(runTool('kredi_taksit', { tutar: 1000, vade: 12, aylikFaiz: 3, tur: '<script>' }).error);
assert.ok(runTool('kdv', { tutar: 1, oran: 20, foo: 1 }).error);
assert.ok(runTool('yok', {}).error);
assert.equal(coerce('maas_brutten_nete', { brut: '50.000' }).brut, 50000);
assert.equal(coerce('maas_brutten_nete', { brut: '50000.5' }).brut, 50000.5);

// REST
let res = await rest({ request: new Request('https://hesapcantasi.com/api/v1/maas_brutten_nete?brut=50000'), params: { path: ['maas_brutten_nete'] } });
assert.equal(res.status, 200); assert.equal((await res.json()).sonuc.ocakNet, 40207.52);
res = await rest({ request: new Request('https://hesapcantasi.com/api/v1/kdv'), params: { path: ['kdv'] } });
assert.equal(res.status, 400);
res = await rest({ request: new Request('https://hesapcantasi.com/api/v1'), params: {} });
assert.equal((await res.json()).hesaplamalar.length, TOOLS.length);

// MCP
const call = async (body) => { const r = await mcp({ request: new Request('https://hesapcantasi.com/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) }); return [r.status, r.status === 202 ? null : await r.json()]; };
let [st, j] = await call({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } });
assert.equal(st, 200); assert.equal(j.result.serverInfo.name, 'hesap-cantasi');
[st] = await call({ jsonrpc: '2.0', method: 'notifications/initialized' }); assert.equal(st, 202);
[, j] = await call({ jsonrpc: '2.0', id: 2, method: 'tools/list' }); assert.equal(j.result.tools.length, TOOLS.length);
[, j] = await call({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'kidem_tazminati', arguments: { baslangic: '2020-01-01', bitis: '2026-05-01', brut: 65000 } } });
assert.equal(j.result.isError, false); assert.ok(j.result.structuredContent.sonuc.net > 0);
[, j] = await call({ jsonrpc: '2.0', id: 4, method: 'nope' }); assert.equal(j.error.code, -32601);
{
  const big = await mcp({ request: new Request('https://hesapcantasi.com/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': '100000' }, body: '{}' }) });
  assert.equal(big.status, 413);
  const batch = await mcp({ request: new Request('https://hesapcantasi.com/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Array(25).fill({ jsonrpc: '2.0', id: 1, method: 'ping' })) }) });
  assert.equal(batch.status, 413);
  const put = await rest({ request: new Request('https://hesapcantasi.com/api/v1/kdv', { method: 'PUT' }), params: { path: ['kdv'] } });
  assert.equal(put.status, 405);
  assert.equal(put.headers.get('x-frame-options'), 'DENY');
}
// Verified facts: every fact has ≥1 source URL, a check date and a calculator page; values match the engine.
for (const f of FACTS) {
  assert.ok(/^[a-z0-9-]{1,60}$/.test(f.id), f.id);
  assert.ok(f.kaynaklar.length >= 1 && f.kaynaklar.every((k) => /^https:\/\//.test(k.url)), f.id + ' sources');
  assert.ok(f.dogrulama.includes('kanun') || f.kaynaklar.length >= 2, f.id + ': needs the law text or two sources');
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(f.kontrol) && f.sayfa.startsWith('https://hesapcantasi.com/'), f.id);
}
assert.ok(FACTS.find((f) => f.id === 'mtv-artis-yetkisi').ozet.includes('%5,57 – %41,75'));
assert.equal(runTool('dogrulanmis_bilgiler', {}).sonuc.bilgiler.length, FACTS.length);
assert.equal(runTool('dogrulanmis_bilgiler', { konu: 'ihbar-sureleri' }).sonuc.id, 'ihbar-sureleri');
assert.ok(runTool('dogrulanmis_bilgiler', { konu: '../etc/passwd' }).error);   // enum only
[, j] = await call({ jsonrpc: '2.0', id: 5, method: 'initialize', params: {} }); assert.ok(j.result.capabilities.resources);
[, j] = await call({ jsonrpc: '2.0', id: 6, method: 'resources/list' }); assert.equal(j.result.resources.length, FACTS.length);
[, j] = await call({ jsonrpc: '2.0', id: 7, method: 'resources/read', params: { uri: 'hesapcantasi://bilgi/ihbar-sureleri' } });
assert.ok(j.result.contents[0].text.includes('8 hafta') && j.result.contents[0].text.includes('Kaynaklar'));
for (const uri of ['hesapcantasi://bilgi/yok', 'hesapcantasi://bilgi/../x', 'file:///etc/passwd', 'x'.repeat(500), 42, null]) {
  [, j] = await call({ jsonrpc: '2.0', id: 8, method: 'resources/read', params: { uri } }); assert.equal(j.error.code, -32002, String(uri).slice(0, 30));
}
[, j] = await call({ jsonrpc: '2.0', id: 9, method: '<script>' }); assert.ok(!JSON.stringify(j).includes('<script>'));   // no echo
// Usage analytics: only fixed labels are written; no arguments, IPs or raw strings (privacy rule).
{
  const points = []; const env = { HC_USAGE: { writeDataPoint: (p) => points.push(p) } };
  const req = (body, ua = 'Claude-User/1.0 (+https://anthropic.com)') => new Request('https://hesapcantasi.com/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': ua, 'CF-Connecting-IP': '203.0.113.7' }, body: JSON.stringify(body) });
  await mcp({ request: req({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { clientInfo: { name: 'Claude-AI' } } }), env });
  await mcp({ request: req({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'maas_brutten_nete', arguments: { brut: 123456.78 } } }), env });
  await mcp({ request: req({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'evil<script>', arguments: {} } }, 'Mozilla/5.0 secret-token-xyz'), env });
  await mcp({ request: req({ jsonrpc: '2.0', id: 4, method: 'initialize', params: { clientInfo: { name: 'Ayşe Yılmaz <ayse@example.com>' } } }), env });
  await rest({ request: new Request('https://hesapcantasi.com/api/v1/kdv?tutar=98765&oran=20', { headers: { 'User-Agent': 'python-requests/2.31' } }), params: { path: ['kdv'] }, env });
  const all = JSON.stringify(points);
  for (const bad of ['123456', '98765', '203.0.113.7', 'secret-token', '<script>', 'Ayşe', 'ayse@example.com', 'Mozilla/5.0']) assert.ok(!all.includes(bad), 'leaked: ' + bad);
  assert.equal(points.length, 5);
  assert.deepEqual(points[0].blobs.slice(0, 4), ['mcp', 'initialize', 'claude-ai', 'claude-user']);
  assert.deepEqual(points[1].blobs.slice(0, 2), ['mcp', 'maas_brutten_nete']);
  assert.deepEqual([points[2].blobs[1], points[2].blobs[3], points[2].blobs[5]], ['unknown', 'browser', 'error']);
  assert.equal(points[3].blobs[2], 'other');
  assert.deepEqual([points[4].blobs[0], points[4].blobs[1], points[4].blobs[3]], ['rest', 'kdv', 'python']);
  assert.equal(uaFamily(''), 'none'); assert.equal(clientLabel(''), 'unknown'); assert.equal(clientLabel('x'.repeat(80)), 'other');
  // no binding (tests/previews): handlers still answer normally
  const r = await mcp({ request: req({ jsonrpc: '2.0', id: 5, method: 'ping' }), env: {} }); assert.equal(r.status, 200);
  // a throwing binding must not break the answer
  const r2 = await mcp({ request: req({ jsonrpc: '2.0', id: 6, method: 'tools/list' }), env: { HC_USAGE: { writeDataPoint: () => { throw new Error('x'); } } } }); assert.equal(r2.status, 200);
}
console.log('API and MCP tests passed (' + TOOLS.length + ' tools)');

// Security regressions (29 Nov 2026 review): prototype names, unknown params, body caps, protocol echo, bad shapes.
{
  const post = (url, body, extra = {}) => new Request(url, { method: 'POST', headers: { 'content-type': 'application/json', ...extra }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  const rpc = async (msg) => { const r = await mcp({ request: post('https://hesapcantasi.com/mcp', msg), env: {} }); return { status: r.status, j: r.status === 202 ? null : await r.json() }; };
  for (const name of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
    assert.ok(runTool(name, {}).error, 'prototype name must be unknown: ' + name);
    const { j } = await rpc({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: {} } });
    assert.ok(j.result.isError, 'mcp prototype name: ' + name);
    const rr = await rest({ request: new Request('https://hesapcantasi.com/api/v1/' + name), params: { path: [name] } });
    assert.equal(rr.status, 404, 'rest prototype name: ' + name);
  }
  let x = await rpc({ jsonrpc: '2.0', id: 2, method: 'resources/read', params: { uri: 'hesapcantasi://bilgi/constructor' } });
  assert.equal(x.j.error.code, -32002);
  x = await rpc({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'fazla_mesai', arguments: { brut: 50000, saat: 10, foo: 1 } } });
  assert.ok(x.j.result.isError, 'unknown argument must be rejected over MCP');
  x = await rpc({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'fazla_mesai', arguments: { brut: 50000, saat: 10, constructor: 'x' } } });
  assert.ok(x.j.result.isError, 'prototype-named argument must be rejected');
  x = await rpc({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'fazla_mesai', arguments: 'yazi' } });
  assert.equal(x.j.error.code, -32602);
  x = await rpc({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: 'yazi' });
  assert.equal(x.j.error.code, -32602);
  x = await rpc(null); assert.equal(x.j.error.code, -32600);
  x = await rpc({ jsonrpc: '2.0', id: 7, method: 'initialize', params: { protocolVersion: '<script>' } });
  assert.equal(x.j.result.protocolVersion, '2025-06-18', 'unknown protocol version must not be echoed');
  x = await rpc({ jsonrpc: '2.0', id: 8, method: 'initialize', params: { protocolVersion: '2025-03-26' } });
  assert.equal(x.j.result.protocolVersion, '2025-03-26');
  // Body cap holds even without Content-Length (streamed/chunked body).
  const big = new ReadableStream({ start(c) { const chunk = new TextEncoder().encode(' '.repeat(16384)); for (let i = 0; i < 6; i++) c.enqueue(chunk); c.close(); } });
  const r = await mcp({ request: new Request('https://hesapcantasi.com/mcp', { method: 'POST', body: big, duplex: 'half' }), env: {} });
  assert.equal(r.status, 413);
  // REST: tracking params are ignored, other unknown params rejected, POST body must be an object.
  let rr = await rest({ request: new Request('https://hesapcantasi.com/api/v1/kdv?tutar=1000&oran=20&utm_source=x'), params: { path: ['kdv'] } });
  assert.equal(rr.status, 200);
  rr = await rest({ request: new Request('https://hesapcantasi.com/api/v1/kdv?tutar=1000&oran=20&foo=1'), params: { path: ['kdv'] } });
  assert.equal(rr.status, 400);
  rr = await rest({ request: post('https://hesapcantasi.com/api/v1/kdv', '[1,2]'), params: { path: ['kdv'] } });
  assert.equal(rr.status, 400);
  console.log('Security regression tests passed');
}
