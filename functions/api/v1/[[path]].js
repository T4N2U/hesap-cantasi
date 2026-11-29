// REST API: GET /api/v1                → list of calculators
//           GET /api/v1/{name}?a=1&b=2 → result (POST with a JSON body also works)
import { TOOLS, runTool, coerce, schemaFor } from '../../../lib/tools.js';
import { CORS, json, readCapped } from '../../../lib/cors.js';
import { record } from '../../../lib/usage.js';

export async function onRequest({ request, params, env }) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const name = (params.path || [])[0];
  if (!name) {
    record(env, request, { kanal: 'rest', ad: 'index' });
    return json({
      ad: 'Hesap Çantası API', aciklama: 'Türkiye için maaş, tazminat, vergi, kira ve kredi hesaplamaları. Ücretsiz, anahtar gerekmez.',
      openapi: 'https://hesapcantasi.com/openapi.json', mcp: 'https://hesapcantasi.com/mcp',
      hesaplamalar: TOOLS.map((t) => ({ ad: t.name, aciklama: t.description, url: `https://hesapcantasi.com/api/v1/${t.name}`, parametreler: schemaFor(t) })),
    });
  }
  // Tracking parameters on shared links (utm_*, gclid, fbclid) are dropped; any other unknown parameter is rejected.
  let raw = Object.fromEntries([...new URL(request.url).searchParams].filter(([k]) => !/^(utm_[a-z]+|gclid|fbclid|ref)$/i.test(k)));
  if (!['GET', 'POST'].includes(request.method)) return json({ error: 'Yalnızca GET ve POST.' }, 405);
  if (request.method === 'POST') {
    const b = await readCapped(request, 16384);
    if (b.tooLarge) return json({ error: 'İstek çok büyük.' }, 413);
    let body; try { body = JSON.parse(b.text); } catch { return json({ error: 'Gövde geçerli JSON değil.' }, 400); }
    if (body === null || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'Gövde bir JSON nesnesi olmalı.' }, 400);
    raw = { ...raw, ...body };
  }
  const out = runTool(name, coerce(name, raw));
  record(env, request, { kanal: 'rest', ad: name, ok: !out.error });
  return json(out, out.error ? (out.araclar ? 404 : 400) : 200);
}
