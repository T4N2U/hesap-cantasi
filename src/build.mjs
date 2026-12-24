import { mkdirSync, writeFileSync, cpSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE } from './site.mjs';
import * as E from '../static/assets/engine.js';
import { CALCULATORS, INFO_PAGES, LEGAL_PAGES } from './content.mjs';
import { pick as pickGundem } from '../static/assets/season.js';
import { TOOLS, schemaFor } from '../lib/tools.js';
import { FACTS } from '../lib/facts.js';
import { INDEXED_AMOUNTS as IDX } from './indexed-amounts.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'dist');
const P = E.PARAMS;
const fmt = E.fmt, tl = E.tl;
const VERSION = Date.now().toString(36);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(join(ROOT, 'static'), OUT, { recursive: true });

const pages = []; // indexable pages, for the sitemap
let pageCount = 0;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const trDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${E.AYLAR[m - 1]} ${y}`; };

function adSlot(name) {
  if (!SITE.adsenseClient) return '';
  return `<div class="ad"><ins class="adsbygoogle" style="display:block;width:100%" data-ad-client="${SITE.adsenseClient}" data-ad-format="auto" data-full-width-responsive="true" data-slot-name="${name}"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({});</script></div>`;
}

// SEO rule (owner, 5 Dec 2026): Google cuts titles after ~60 and descriptions after ~155 characters, so the build
// refuses any page over those limits instead of publishing a cut-off result. Shorten the text; never raise the limits.
const SEO_MAX = { title: 60, description: 155 };
const seoErrors = [];
function layout({ path, title, description, body, schema = [], crumbs = [], index = true }) {
  if ([...title].length > SEO_MAX.title) seoErrors.push(`${path}: title ${[...title].length} > ${SEO_MAX.title}: ${title}`);
  if ([...(description || '')].length > SEO_MAX.description) seoErrors.push(`${path}: description ${[...description].length} > ${SEO_MAX.description}`);
  const url = SITE.url + path;
  const bc = crumbs.length ? {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Ana sayfa', path: '/' }, ...crumbs].map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: SITE.url + c.path })),
  } : null;
  const ld = [...schema, bc].filter(Boolean).map((s) => `<script type="application/ld+json">${JSON.stringify(s).replace(/</g, '\\u003c')}</script>`).join('');
  const crumbHtml = crumbs.length ? `<div class="crumbs"><a href="/">Ana sayfa</a> › ${crumbs.map((c, i) => i === crumbs.length - 1 ? esc(c.name) : `<a href="${c.path}">${esc(c.name)}</a>`).join(' › ')}</div>` : '';
  const html = `<!doctype html>
<html lang="tr"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">${index ? '' : '\n<meta name="robots" content="noindex,follow">'}
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}"><meta property="og:site_name" content="${SITE.name}"><meta property="og:locale" content="tr_TR">
<meta name="theme-color" content="#0f6b4f">
<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/style.css?v=${VERSION}">
${SITE.adsenseClient ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${SITE.adsenseClient}" crossorigin="anonymous"></script>` : ''}
${SITE.ga4 ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${SITE.ga4}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${SITE.ga4}');</script>` : ''}
${ld}
</head><body>
<header class="top"><div class="wrap"><a class="logo" href="/"><img src="/assets/logo.svg?v=${VERSION}" width="30" height="30" alt="">${SITE.name}</a>
<nav class="main"><a href="/maas-hesaplama/">Maaş</a><a href="/kidem-tazminati-hesaplama/">Kıdem</a><a href="/kira-artis-hesaplama/">Kira</a><a href="/kredi-hesaplama/">Kredi</a><a href="/tum-hesaplamalar/">Tümü</a></nav></div></header>
<main class="wrap">${crumbHtml}${body}</main>
<footer><div class="wrap"><div class="fl"><a href="/hakkimizda/">Hakkımızda</a><a href="/iletisim/">İletişim</a><a href="/gizlilik-politikasi/">Gizlilik ve çerezler</a><a href="/kullanim-kosullari/">Kullanım koşulları</a><a href="/tum-hesaplamalar/">Tüm hesaplamalar</a></div>
<div>Hesaplamalar bilgilendirme amaçlıdır; resmi bordro, sözleşme veya banka teklifinin yerine geçmez. Parametreler son olarak ${trDate(P.updated)} tarihinde güncellendi.</div>
<div>© ${new Date().getFullYear()} ${SITE.name}</div></div></footer>
<script type="module" src="/assets/app.js?v=${VERSION}"></script>
${SITE.cfBeacon ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${SITE.cfBeacon}"}'></script>` : ''}
</body></html>`;
  const file = join(OUT, path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
  pageCount++;
  if (index) pages.push(path);
}

const faqSchema = (faq) => faq?.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })) } : null;
const faqHtml = (faq) => faq?.length ? `<section class="faq prose"><h2>Sık sorulan sorular</h2>${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>` : '';
const appSchema = (c) => ({ '@context': 'https://schema.org', '@type': 'WebApplication', name: c.h1, url: SITE.url + c.path, applicationCategory: 'FinanceApplication', operatingSystem: 'Any', inLanguage: 'tr', offers: { '@type': 'Offer', price: '0', priceCurrency: 'TRY' } });

function sidebar(currentPath, extra = '') {
  const list = CALCULATORS.filter((c) => c.path !== currentPath).slice(0, 9).map((c) => `<li><a href="${c.path}">${c.short}</a></li>`).join('');
  return `<aside class="side">${extra}<div class="card"><h4>Diğer hesaplamalar</h4><ul>${list}</ul></div>${adSlot('sidebar')}</aside>`;
}

// ---------- Calculator pages ----------
for (const c of CALCULATORS) {
  const body = `<span class="stamp">Güncellendi: ${trDate(c.updated || P.updated)}</span>
<h1>${c.h1}</h1><p class="lead">${c.lead}</p>
<div class="grid"><div>
<div class="card">${c.form}<div class="result" aria-live="polite"></div></div>
${adSlot('below-calc')}
<section class="prose">${typeof c.content === "function" ? c.content() : c.content}</section>
${c.extra ? c.extra() : ''}
${faqHtml(c.faq)}
</div>${sidebar(c.path)}</div>`;
  layout({ path: c.path, title: c.title, description: c.description, body, schema: [appSchema(c), faqSchema(c.faq)], crumbs: [{ name: c.short, path: c.path }] });
}

// ---------- Info pages ----------
for (const p of INFO_PAGES) {
  layout({ path: p.path, title: p.title, description: p.description, body: `<span class="stamp">Güncellendi: ${trDate(P.updated)}</span><h1>${p.h1}</h1><div class="grid"><div class="prose">${p.body()}${faqHtml(p.faq)}</div>${sidebar(p.path)}</div>`, schema: [faqSchema(p.faq)], crumbs: [{ name: p.short, path: p.path }] });
}
for (const p of LEGAL_PAGES) {
  layout({ path: p.path, title: `${p.h1} | ${SITE.name}`, description: p.description, body: `<h1>${p.h1}</h1><div class="prose">${p.body}</div>`, crumbs: [{ name: p.h1, path: p.path }] });
}

// ---------- Programmatic: brütten nete ----------
const brutAmounts = [];
for (let v = 35000; v <= 150000; v += 2500) brutAmounts.push(v);
for (let v = 160000; v <= 300000; v += 10000) brutAmounts.push(v);
for (let v = 350000; v <= 500000; v += 50000) brutAmounts.push(v);
const netAmounts = [];
for (let v = 30000; v <= 120000; v += 2500) netAmounts.push(v);
for (let v = 130000; v <= 250000; v += 10000) netAmounts.push(v);

const bordroTable = (r) => `<div class="tablewrap"><table><thead><tr><th>Ay</th><th>Brüt</th><th>SGK+İşsizlik</th><th>Gelir V.</th><th>Damga V.</th><th>Net</th></tr></thead><tbody>${r.aylar.map((a) => `<tr><td>${a.ay}</td><td>${fmt(a.brut)}</td><td>${fmt(a.sgk + a.issizlik)}</td><td>${fmt(a.gv)}</td><td>${fmt(a.damga)}</td><td><b>${fmt(a.net)}</b></td></tr>`).join('')}<tr><td><b>Toplam</b></td><td>${fmt(r.toplam.brut)}</td><td>${fmt(r.toplam.sgk + r.toplam.issizlik)}</td><td>${fmt(r.toplam.gv)}</td><td>${fmt(r.toplam.damga)}</td><td><b>${fmt(r.toplam.net)}</b></td></tr></tbody></table></div>`;
const kStr = (v) => fmt(v, 0);
// The 8 closest amounts that are open to search engines (never link to noindex pages).
const nearby = (arr, v, mk) => {
  const near = arr.filter((x) => x !== v).sort((a, b) => Math.abs(a - v) - Math.abs(b - v)).slice(0, 8).sort((a, b) => a - b);
  return near.length ? `<h2>Yakın tutarlar</h2><ul class="links">${near.map((x) => `<li><a href="${mk(x)}">${kStr(x)} TL</a></li>`).join('')}</ul>` : '';
};
const brutPath = (v) => `/maas/${v}-tl-brut-kac-tl-net/`;
const netPath = (v) => `/maas/${v}-tl-net-kac-tl-brut/`;

for (const v of brutAmounts) {
  const r = E.brutNet(v);
  const o = r.aylar[0], last = r.aylar[11];
  const dilimAy = r.aylar.find((a) => a.dilim > 0.15);
  const h1 = `${kStr(v)} TL brüt maaş kaç TL net? (${P.year})`;
  const faq = [
    [`${kStr(v)} TL brüt maaş Ocak ayında net kaç TL?`, `${P.year} parametreleriyle ${kStr(v)} TL brüt maaşın Ocak ayı neti ${tl(o.net)} olur.`],
    [`Yıl boyunca net maaş neden değişiyor?`, `Gelir vergisi kümülatif matraha göre hesaplanır. Matrah yükseldikçe vergi dilimi artar ve net maaş düşer. Bu maaşta Aralık ayı neti ${tl(last.net)}, yıllık ortalama net ${tl(r.ortalamaNet)} olur.`],
    [`İşverene maliyeti ne kadar?`, `5 puanlık SGK teşvikiyle aylık işveren maliyeti yaklaşık ${tl(o.maliyet)} olur.`],
  ];
  const body = `<span class="stamp">${P.year} parametreleri · Güncellendi: ${trDate(P.updated)}</span>
<h1>${h1}</h1>
<p class="lead">${kStr(v)} TL brüt maaş, ${P.year} yılı Ocak ayında <b>${tl(o.net)}</b> net olarak ele geçer. Yıllık ortalama net ${tl(r.ortalamaNet)}${dilimAy ? `; ${dilimAy.ay} ayında vergi dilimi %${Math.round(dilimAy.dilim * 100)}${({20:"'ye",27:"'ye",35:"'e",40:"'a"})[Math.round(dilimAy.dilim * 100)]} çıkar` : ''}.</p>
<div class="grid"><div>
<div class="card"><div class="summary">
<div class="kv strong"><span>Ocak net maaş</span><b>${tl(o.net)}</b></div>
<div class="kv"><span>Aralık net maaş</span><b>${tl(last.net)}</b></div>
<div class="kv"><span>Yıllık toplam net</span><b>${tl(r.toplam.net)}</b></div>
<div class="kv"><span>SGK + işsizlik kesintisi (aylık)</span><b>${tl(o.sgk + o.issizlik)}</b></div>
<div class="kv"><span>İşverene maliyet (teşvikli)</span><b>${tl(o.maliyet)}</b></div></div>
<p class="note">Farklı bir tutar mı? <a href="/maas-hesaplama/?mod=brut&tutar=${v}" rel="nofollow">Maaş hesaplama aracında düzenleyin →</a></p><button type="button" class="xls" data-xls="page">⬇ Excel\'e aktar</button></div>
${adSlot('prog-top')}
<h2>${kStr(v)} TL brüt maaşın 12 aylık bordrosu</h2>
${bordroTable(r)}
<section class="prose"><h2>Nasıl hesaplandı?</h2><p>Brüt maaştan %14 SGK işçi payı ve %1 işsizlik sigortası düşülerek gelir vergisi matrahı bulunur. Gelir vergisi ${P.year} ücret tarifesine göre kümülatif matrah üzerinden hesaplanır; asgari ücrete isabet eden gelir vergisi ve damga vergisi istisna edilir. Damga vergisi brüt ücretin binde 7,59'udur. Ayrıntılar için <a href="/gelir-vergisi-dilimleri-2026/">gelir vergisi dilimleri</a> sayfasına bakın.</p></section>
${faqHtml(faq)}
${nearby(IDX.brut, v, brutPath)}
</div>${sidebar('', '')}</div>`;
  layout({ path: brutPath(v), index: IDX.brut.includes(v), title: `${kStr(v)} TL Brüt Maaş Kaç TL Net? ${P.year} Hesaplama`, description: `${kStr(v)} TL brüt maaşın ${P.year} net karşılığı Ocak ayında ${tl(o.net)}. 12 aylık bordro, vergi dilimi ve işveren maliyeti.`, body, schema: [faqSchema(faq)], crumbs: [{ name: 'Maaş hesaplama', path: '/maas-hesaplama/' }, { name: `${kStr(v)} TL brüt`, path: brutPath(v) }] });
}

for (const v of netAmounts) {
  const r = E.netBrut(v);
  const o = r.aylar[0], last = r.aylar[11];
  const h1 = `${kStr(v)} TL net maaş kaç TL brüt? (${P.year})`;
  const faq = [
    [`${kStr(v)} TL net maaş için brüt ne olmalı?`, `${P.year} Ocak ayında ${kStr(v)} TL net için brüt maaşın ${tl(o.brut)} olması gerekir.`],
    [`Net sabitse brüt neden artıyor?`, `Kümülatif vergi matrahı yükseldikçe vergi dilimi artar. Aynı neti korumak için Aralık ayında brüt ${tl(last.brut)} olmalıdır.`],
  ];
  const body = `<span class="stamp">${P.year} parametreleri · Güncellendi: ${trDate(P.updated)}</span>
<h1>${h1}</h1>
<p class="lead">${kStr(v)} TL net maaş için ${P.year} Ocak ayında <b>${tl(o.brut)}</b> brüt ücret gerekir. Yıl boyunca aynı neti almak için toplam brüt ${tl(r.toplam.brut)} olur.</p>
<div class="grid"><div>
<div class="card"><div class="summary">
<div class="kv strong"><span>Ocak brüt maaş</span><b>${tl(o.brut)}</b></div>
<div class="kv"><span>Aralık brüt maaş</span><b>${tl(last.brut)}</b></div>
<div class="kv"><span>Yıllık toplam brüt</span><b>${tl(r.toplam.brut)}</b></div>
<div class="kv"><span>Aylık işveren maliyeti (Ocak)</span><b>${tl(o.maliyet)}</b></div></div>
<p class="note"><a href="/maas-hesaplama/?mod=net&tutar=${v}" rel="nofollow">Maaş hesaplama aracında düzenleyin →</a></p><button type="button" class="xls" data-xls="page">⬇ Excel\'e aktar</button></div>
${adSlot('prog-top')}
<h2>${kStr(v)} TL net için 12 aylık brüt tablo</h2>
${bordroTable(r)}
${faqHtml(faq)}
${nearby(IDX.net, v, netPath)}
</div>${sidebar('', '')}</div>`;
  layout({ path: netPath(v), index: IDX.net.includes(v), title: `${kStr(v)} TL Net Maaş Kaç TL Brüt? ${P.year} Hesaplama`, description: `${kStr(v)} TL net maaş için ${P.year} Ocak brüt karşılığı ${tl(o.brut)}. 12 aylık netten brüte tablo ve işveren maliyeti.`, body, schema: [faqSchema(faq)], crumbs: [{ name: 'Maaş hesaplama', path: '/maas-hesaplama/' }, { name: `${kStr(v)} TL net`, path: netPath(v) }] });
}

// ---------- Programmatic: kira artışı ----------
const kiraAmounts = [];
for (let v = 5000; v <= 50000; v += 1000) kiraAmounts.push(v);
for (let v = 55000; v <= 100000; v += 5000) kiraAmounts.push(v);
const kiraPath = (v) => `/kira-artisi/${v}-tl-kira-ne-kadar-olur/`;
const kNow = P.kiraOranlari[0];
for (const v of kiraAmounts) {
  const r = E.kiraArtis(v, kNow.oran);
  const rows = P.kiraOranlari.map((k) => { const x = E.kiraArtis(v, k.oran); return `<tr><td>${k.ay}</td><td>%${fmt(k.oran)}</td><td>${fmt(x.artis)}</td><td><b>${fmt(x.yeni)}</b></td></tr>`; }).join('');
  const faq = [
    [`${kStr(v)} TL kira ${kNow.ay} ayında en fazla ne kadar olur?`, `${kNow.ay} için yasal üst sınır %${fmt(kNow.oran)} olduğundan ${kStr(v)} TL kira en fazla ${tl(r.yeni)} olabilir.`],
    [`Ev sahibi bu orandan fazla zam yapabilir mi?`, `Konut ve çatılı işyeri kiralarında, yenilenen kira dönemi için yapılacak artış TÜFE'nin 12 aylık ortalamasını geçemez (TBK m.344). Taraflar daha düşük bir oranda anlaşabilir. 5 yılı dolduran sözleşmelerde hâkim kira tespitinde farklı kriterler uygulanabilir.`],
  ];
  const body = `<span class="stamp">${kNow.ay} oranı · Güncellendi: ${trDate(P.updated)}</span>
<h1>${kStr(v)} TL kira ne kadar olur? (${kNow.ay})</h1>
<p class="lead">${kNow.ay} ayında yenilenen sözleşmelerde ${kStr(v)} TL kira, yasal üst sınır olan %${fmt(kNow.oran)} ile en fazla <b>${tl(r.yeni)}</b> olabilir. Aylık artış ${tl(r.artis)}.</p>
<div class="grid"><div>
<div class="card"><div class="summary"><div class="kv strong"><span>Yeni kira (en fazla)</span><b>${tl(r.yeni)}</b></div><div class="kv"><span>Aylık artış</span><b>${tl(r.artis)}</b></div><div class="kv"><span>Yıllık ek ödeme</span><b>${tl(r.yillikFark)}</b></div></div>
<p class="note"><a href="/kira-artis-hesaplama/?kira=${v}" rel="nofollow">Farklı tutar veya oranla hesaplayın →</a></p><button type="button" class="xls" data-xls="page">⬇ Excel\'e aktar</button></div>
${adSlot('prog-top')}
<h2>Aylara göre ${kStr(v)} TL kira artışı</h2>
<div class="tablewrap"><table><thead><tr><th>Uygulama ayı</th><th>Oran</th><th>Artış</th><th>Yeni kira</th></tr></thead><tbody>${rows}</tbody></table></div>
${faqHtml(faq)}
${nearby(IDX.kira, v, kiraPath)}
</div>${sidebar('', '')}</div>`;
  layout({ path: kiraPath(v), index: IDX.kira.includes(v), title: `${kStr(v)} TL Kira Ne Kadar Olur? ${kNow.ay} Kira Artışı`, description: `${kNow.ay} kira artış oranı %${fmt(kNow.oran)} ile ${kStr(v)} TL kira en fazla ${tl(r.yeni)} olur. Önceki aylarla karşılaştırma tablosu.`, body, schema: [faqSchema(faq)], crumbs: [{ name: 'Kira artış hesaplama', path: '/kira-artis-hesaplama/' }, { name: `${kStr(v)} TL kira`, path: kiraPath(v) }] });
}

// ---------- Programmatic: kıdem tazminatı by salary ----------
const kidemAmounts = [];
for (let v = 35000; v <= 70000; v += 2500) kidemAmounts.push(v);
for (let v = 75000; v <= 150000; v += 5000) kidemAmounts.push(v);
const kidemPath = (v) => `/kidem-tazminati/${v}-tl-maas-kidem-tazminati/`;
const tavanNow = P.kidemTavan.at(-1);
const kidemYears = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30];
for (const v of kidemAmounts) {
  const esas = Math.min(v, tavanNow.tutar);
  const rows = kidemYears.map((y) => { const b = esas * y; return `<tr><td>${y} yıl</td><td>${fmt(b)}</td><td>${fmt(b * P.damga)}</td><td><b>${fmt(b * (1 - P.damga))}</b></td></tr>`; }).join('');
  const y5 = esas * 5 * (1 - P.damga), y10 = esas * 10 * (1 - P.damga);
  const capped = v > tavanNow.tutar;
  const faq = [
    [`${kStr(v)} TL maaşla 5 yıl çalışan ne kadar kıdem tazminatı alır?`, `Yaklaşık ${tl(y5)} net (damga vergisi düşülmüş).${capped ? ` Brüt ücret tavanı aştığı için ${tl(tavanNow.tutar)} esas alınır.` : ''}`],
    [`${kStr(v)} TL maaşla 10 yıl çalışan ne kadar alır?`, `Yaklaşık ${tl(y10)} net.`],
    ['Yan haklar hesaba katılır mı?', 'Evet. Düzenli ödenen yemek, yol, ikramiye gibi yan haklar brüt ücrete eklenerek giydirilmiş ücret bulunur. Bu tablo yalnızca brüt maaşı esas alır.'],
  ];
  const body = `<span class="stamp">Tavan ${tl(tavanNow.tutar)} · Güncellendi: ${trDate(P.updated)}</span>
<h1>${kStr(v)} TL maaşla kıdem tazminatı ne kadar? (${P.year})</h1>
<p class="lead">${kStr(v)} TL brüt maaşla her tam çalışma yılı için <b>${tl(esas * (1 - P.damga))}</b> net kıdem tazminatı hesaplanır${capped ? ` (maaş tavanı aştığından ${tl(tavanNow.tutar)} esas alınır)` : ''}. 5 yılda ${tl(y5)}, 10 yılda ${tl(y10)}.</p>
<div class="grid"><div>
<div class="card"><div class="summary"><div class="kv strong"><span>Yıl başına net tazminat</span><b>${tl(esas * (1 - P.damga))}</b></div><div class="kv"><span>Esas alınan ücret</span><b>${tl(esas)}${capped ? ' (tavan)' : ''}</b></div><div class="kv"><span>Geçerli tavan</span><b>${tl(tavanNow.tutar)}</b></div></div>
<p class="note"><a href="/kidem-tazminati-hesaplama/?brut=${v}" rel="nofollow">Giriş–çıkış tarihinizle tam hesaplayın →</a></p><button type="button" class="xls" data-xls="page">⬇ Excel\'e aktar</button></div>
${adSlot('prog-top')}
<h2>Çalışma süresine göre ${kStr(v)} TL maaşın kıdem tazminatı</h2>
<div class="tablewrap"><table><thead><tr><th>Süre</th><th>Brüt</th><th>Damga V.</th><th>Net</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">Ay ve günler orantılı eklenir. Tablo ${trDate(tavanNow.from)} – ${trDate(tavanNow.to)} tavanıyla hesaplanmıştır.</p>
${faqHtml(faq)}
${nearby(IDX.kidem, v, kidemPath)}
</div>${sidebar('', '')}</div>`;
  layout({ path: kidemPath(v), index: IDX.kidem.includes(v), title: `${kStr(v)} TL Maaşla Kıdem Tazminatı Ne Kadar? ${P.year} Tablo`, description: `${kStr(v)} TL brüt maaşla 1–30 yıl kıdem tazminatı tablosu. Yıl başına net ${tl(esas * (1 - P.damga))}, güncel tavan ${tl(tavanNow.tutar)}.`, body, schema: [faqSchema(faq)], crumbs: [{ name: 'Kıdem tazminatı', path: '/kidem-tazminati-hesaplama/' }, { name: `${kStr(v)} TL maaş`, path: kidemPath(v) }] });
}

// ---------- Programmatic: kredi taksit tables by amount ----------
const krediAmounts = [25000, 50000, 75000, 100000, 125000, 150000, 200000, 250000, 300000, 400000, 500000, 750000, 1000000];
const krediPath = (v) => `/kredi/${v}-tl-kredi-taksit-hesaplama/`;
const vadeler = [6, 12, 18, 24, 36];
const faizler = [2.5, 3, 3.5, 4, 4.5];
for (const v of krediAmounts) {
  const head = `<tr><th>Aylık faiz</th>${vadeler.map((n) => `<th>${n} ay</th>`).join('')}</tr>`;
  const rows = faizler.map((f) => `<tr><td>%${fmt(f)}</td>${vadeler.map((n) => `<td>${fmt(E.kredi({ tutar: v, vade: n, aylikFaiz: f, tur: 'ihtiyac' }).taksit)}</td>`).join('')}</tr>`).join('');
  const ex = E.kredi({ tutar: v, vade: 24, aylikFaiz: 3.5, tur: 'ihtiyac' });
  const exK = E.kredi({ tutar: v, vade: 12, aylikFaiz: 3.5, tur: 'ihtiyac' });
  const faq = [
    [`${kStr(v)} TL kredinin 12 ay taksiti ne kadar?`, `Aylık %3,50 faizle, KKDF ve BSMV dahil yaklaşık ${tl(exK.taksit)}. Toplam geri ödeme ${tl(exK.toplam)}.`],
    [`${kStr(v)} TL kredinin 24 ay taksiti ne kadar?`, `Aylık %3,50 faizle, KKDF ve BSMV dahil yaklaşık ${tl(ex.taksit)}. Toplam geri ödeme ${tl(ex.toplam)}.`],
    ['Tablodaki taksitlere vergiler dahil mi?', 'Evet. İhtiyaç kredisi için faiz üzerinden %15 KKDF ve %15 BSMV eklenmiştir. Dosya masrafı ve sigorta dahil değildir.'],
  ];
  const body = `<span class="stamp">KKDF + BSMV dahil · Güncellendi: ${trDate(P.updated)}</span>
<h1>${kStr(v)} TL kredi taksit hesaplama</h1>
<p class="lead">${kStr(v)} TL ihtiyaç kredisinin aylık %3,50 faizle 24 ay taksiti yaklaşık <b>${tl(ex.taksit)}</b>, 12 ay taksiti ${tl(exK.taksit)} (KKDF ve BSMV dahil). Farklı faiz ve vadeler için tabloya bakın.</p>
<div class="grid"><div>
<div class="card"><div class="summary"><div class="kv strong"><span>24 ay taksit (%3,50)</span><b>${tl(ex.taksit)}</b></div><div class="kv"><span>Toplam geri ödeme</span><b>${tl(ex.toplam)}</b></div><div class="kv"><span>Faiz + vergiler</span><b>${tl(ex.maliyet)}</b></div></div>
<p class="note"><a href="/kredi-hesaplama/?tutar=${v}" rel="nofollow">Bankanızın faiz oranıyla ödeme planı çıkarın →</a></p><button type="button" class="xls" data-xls="page">⬇ Excel\'e aktar</button></div>
${adSlot('prog-top')}
<h2>${kStr(v)} TL ihtiyaç kredisi taksit tablosu</h2>
<div class="tablewrap"><table><thead>${head}</thead><tbody>${rows}</tbody></table></div>
<p class="note">Aylık taksitler (₺), KKDF %15 ve BSMV %15 dahil. Konut kredisinde bu vergiler alınmaz; taksit daha düşük olur.</p>
${faqHtml(faq)}
<h2>Diğer kredi tutarları</h2><ul class="links">${IDX.kredi.filter((x) => x !== v).map((x) => `<li><a href="${krediPath(x)}">${kStr(x)} TL kredi</a></li>`).join('')}</ul>
</div>${sidebar('', '')}</div>`;
  layout({ path: krediPath(v), index: IDX.kredi.includes(v), title: `${kStr(v)} TL Kredi Taksit Hesaplama: 6–36 Ay Tablosu`, description: `${kStr(v)} TL ihtiyaç kredisinin 6–36 ay taksitleri, farklı faiz oranlarıyla. KKDF ve BSMV dahil; 24 ay %3,50 ile ${tl(ex.taksit)}.`, body, schema: [faqSchema(faq)], crumbs: [{ name: 'Kredi hesaplama', path: '/kredi-hesaplama/' }, { name: `${kStr(v)} TL kredi`, path: krediPath(v) }] });
}

for (const [k, all] of Object.entries({ brut: brutAmounts, net: netAmounts, kira: kiraAmounts, kidem: kidemAmounts, kredi: krediAmounts })) {
  const bad = IDX[k].filter((v) => !all.includes(v));
  if (bad.length) throw new Error(`indexed-amounts ${k}: no page is generated for ${bad.join(', ')}`);
}

// ---------- Hubs ----------
const hubLinks = (title, arr, mk, suffix) => `<h2>${title}</h2><ul class="links">${arr.map((x) => `<li><a href="${mk(x)}">${kStr(x)} TL ${suffix}</a></li>`).join('')}</ul>`;
layout({
  path: '/tum-hesaplamalar/', title: `Tüm Hesaplama Araçları | ${SITE.name}`, description: 'Maaş, tazminat, kira, kredi, mevduat, KDV ve günlük hesaplamaların tam listesi.',
  body: `<h1>Tüm hesaplamalar</h1><div class="tiles">${CALCULATORS.map((c) => `<a class="tile" href="${c.path}"><b>${c.short}</b><span>${c.tile}</span></a>`).join('')}${INFO_PAGES.map((c) => `<a class="tile" href="${c.path}"><b>${c.short}</b><span>${c.tile}</span></a>`).join('')}</div>
${hubLinks('Brütten nete maaş tabloları', IDX.brut, brutPath, 'brüt')}${hubLinks('Netten brüte maaş tabloları', IDX.net, netPath, 'net')}${hubLinks('Kira artışı tabloları', IDX.kira, kiraPath, 'kira')}${hubLinks('Kıdem tazminatı tabloları', IDX.kidem, kidemPath, 'maaş')}${hubLinks('Kredi taksit tabloları', IDX.kredi, krediPath, 'kredi')}`,
  crumbs: [{ name: 'Tüm hesaplamalar', path: '/tum-hesaplamalar/' }],
});

// ---------- Home ----------
// "Gündemde": seasonal row at the top (static/assets/season.js); app.js re-picks it by the visitor's date.
const ALL_PAGES = Object.fromEntries([...CALCULATORS, ...INFO_PAGES].map((c) => [c.path, { short: c.short, tile: c.tile }]));
const gundemTile = (g) => { const c = ALL_PAGES[g.path]; return `<a class="tile hot" href="${g.path}"><b>${c.short}</b><span>${g.note || c.tile}</span></a>`; };
const gundemHtml = () => `<section class="gundem" aria-labelledby="gundem-h"><h2 id="gundem-h">Gündemde</h2><div class="tiles" id="gundem">${pickGundem(new Date(), 8, P.year).filter((g) => ALL_PAGES[g.path]).slice(0, 4).map(gundemTile).join('')}</div><script type="application/json" id="gundem-pages">${JSON.stringify(ALL_PAGES).replace(/</g, '\\u003c')}</script></section>`;
// Main grid: ordered by year-round demand (Search Console + keyword volume), not by when the page was added.
const HOME_PRIORITY = ['/maas-hesaplama/', '/kidem-tazminati-hesaplama/', '/kira-artis-hesaplama/', '/tapu-harci-hesaplama/', '/kredi-hesaplama/', '/ihbar-tazminati-hesaplama/', '/issizlik-maasi-hesaplama/', '/mevduat-faizi-hesaplama/', '/emlak-vergisi-hesaplama/', '/ikramiye-hesaplama/', '/kdv-hesaplama/', '/zam-hesaplama/', '/fazla-mesai-hesaplama/', '/yillik-izin-hesaplama/', '/yuzde-hesaplama/'];
const HOME_ORDER = [...CALCULATORS].sort((a, b) => { const i = (c) => { const k = HOME_PRIORITY.indexOf(c.path); return k < 0 ? 99 : k; }; return i(a) - i(b); });
const asg = E.brutNet(P.asgariBrut).aylar[0];
layout({
  path: '/', title: `${SITE.name} – Maaş, Tazminat, Kira, Kredi Hesaplama ${P.year}`, description: SITE.description,
  schema: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: SITE.name, url: SITE.url, inLanguage: 'tr' }],
  body: `<h1 style="margin-top:28px">Güncel hesaplamalar, tek yerde</h1>
<p class="lead">${P.year} vergi dilimleri, asgari ücret, kıdem tavanı ve kira artış oranlarıyla güncel, ücretsiz ve hızlı hesaplama araçları. Girdiğiniz bilgiler tarayıcınızdan çıkmaz.</p>
${gundemHtml()}
<div class="card"><div class="summary">
<div class="kv"><span>Net asgari ücret ${P.year}</span><b>${tl(asg.net)}</b></div>
<div class="kv"><span>Kira artış oranı (${kNow.ay})</span><b>%${fmt(kNow.oran)}</b></div>
<div class="kv"><span>Kıdem tazminatı tavanı</span><b>${tl(P.kidemTavan.at(-1).tutar)}</b></div>
<div class="kv"><span>Mevduat stopajı (6 aya kadar)</span><b>%17,5</b></div></div></div>
<div class="tiles">${HOME_ORDER.map((c) => `<a class="tile" href="${c.path}"><b>${c.short}</b><span>${c.tile}</span></a>`).join('')}</div>
${adSlot('home')}
<h2>Popüler maaş sorguları</h2><ul class="links">${IDX.brut.map((v) => `<li><a href="${brutPath(v)}">${kStr(v)} TL brüt kaç net?</a></li>`).join('')}${IDX.net.map((v) => `<li><a href="${netPath(v)}">${kStr(v)} TL net kaç brüt?</a></li>`).join('')}</ul>
<h2>Popüler kıdem ve kredi sorguları</h2><ul class="links">${IDX.kidem.map((v) => `<li><a href="${kidemPath(v)}">${kStr(v)} TL maaşla kıdem tazminatı</a></li>`).join('')}${[50000, 100000, 250000, 500000].map((v) => `<li><a href="${krediPath(v)}">${kStr(v)} TL kredi taksiti</a></li>`).join('')}</ul>
<h2>Popüler kira sorguları</h2><ul class="links">${[10000, 15000, 17000, 20000, 25000, 30000].map((v) => `<li><a href="${kiraPath(v)}">${kStr(v)} TL kira ne kadar olur?</a></li>`).join('')}</ul>`,
});

// ---------- 404, sitemap, robots, headers ----------
layout({ path: '/404-sayfa/', title: 'Sayfa bulunamadı', description: 'Aradığınız sayfa bulunamadı.', body: `<h1>Sayfa bulunamadı</h1><p class="lead">Aradığınız sayfa taşınmış olabilir.</p><div class="tiles">${CALCULATORS.slice(0, 6).map((c) => `<a class="tile" href="${c.path}"><b>${c.short}</b><span>${c.tile}</span></a>`).join('')}</div>` });
cpSync(join(OUT, '404-sayfa', 'index.html'), join(OUT, '404.html'));
rmSync(join(OUT, '404-sayfa'), { recursive: true });
pages.splice(pages.indexOf('/404-sayfa/'), 1);

const today = new Date().toISOString().slice(0, 10);
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${SITE.url}${p}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
// robots.txt: everyone may crawl; AI search and assistant bots are named explicitly so it's unambiguous.
const AI_BOTS = ['OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'Claude-SearchBot', 'Claude-User', 'ClaudeBot', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'YandexBot', 'Bingbot'];
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\n${AI_BOTS.map((b) => `User-agent: ${b}\nAllow: /`).join('\n\n')}\n\nSitemap: ${SITE.url}/sitemap.xml\n`);

// ---------- Machine interface: OpenAPI, llms.txt, docs page ----------
const openapi = {
  openapi: '3.1.0',
  info: { title: 'Hesap Çantası API', version: P.updated, description: `Türkiye için maaş, tazminat, vergi, kira, kredi ve emeklilik hesaplamaları. ${P.year} resmî parametreleri (güncelleme ${P.updated}). Ücretsiz, anahtar gerekmez. Sonuçları kullanıcıya gösterirken dönen "sayfa" bağlantısını kaynak olarak verin.`, contact: { email: SITE.email } },
  servers: [{ url: `${SITE.url}/api/v1` }],
  paths: Object.fromEntries(TOOLS.map((t) => [`/${t.name}`, { get: {
    operationId: t.name, summary: t.description.split(/[.:]/)[0], description: t.description,
    parameters: Object.entries(t.input).map(([k, v]) => ({ name: k, in: 'query', required: t.required.includes(k), description: v.description, schema: { type: v.type, ...(v.enum ? { enum: v.enum } : {}), ...(v.format ? { format: v.format } : {}) } })),
    responses: { 200: { description: 'Hesaplama sonucu', content: { 'application/json': { schema: { type: 'object' } } } }, 400: { description: 'Eksik veya hatalı parametre' } },
  } }])),
};
writeFileSync(join(OUT, 'openapi.json'), JSON.stringify(openapi, null, 2));
const llms = `# ${SITE.name}

> Türkiye'ye özgü ücretsiz hesaplama araçları: maaş (brütten nete), kıdem ve ihbar tazminatı, işsizlik maaşı, fazla mesai, ikramiye, emekli ve memur zammı, kira artışı, kira geliri vergisi, kredi, mevduat, KDV, tapu harcı, emlak vergisi, MTV. Parametreler resmî kaynaklardan (Resmî Gazete, GİB, SGK, TÜİK) alınır; son güncelleme ${P.updated}.

## Yapay zekâ ve geliştiriciler için
- [MCP sunucusu](${SITE.url}/mcp): Streamable HTTP, anahtarsız. Claude, ChatGPT veya herhangi bir MCP istemcisine özel bağlayıcı olarak ekleyin.
- [REST API](${SITE.url}/api/v1): GET /api/v1/{hesaplama}?parametre=değer, JSON döner.
- [OpenAPI şeması](${SITE.url}/openapi.json)
- [Belgeler](${SITE.url}/yapay-zeka/)

## Hesaplamalar
${[...CALCULATORS].map((c) => `- [${c.short}](${SITE.url}${c.path}): ${c.description}`).join('\n')}

## Güncel bilgi sayfaları
${INFO_PAGES.map((c) => `- [${c.short}](${SITE.url}${c.path}): ${c.description}`).join('\n')}

## Doğrulanmış bilgiler (kaynaklı)
Resmî metinden veya en az iki bağımsız kaynaktan doğrulanmış kurallar ve oranlar. MCP'de resource (\`hesapcantasi://bilgi/{konu}\`), REST'te \`${SITE.url}/api/v1/dogrulanmis_bilgiler?konu={konu}\`.
${FACTS.map((f) => `- [${f.baslik}](${SITE.url}/api/v1/dogrulanmis_bilgiler?konu=${f.id}): ${f.ozet} (son kontrol ${f.kontrol})`).join('\n')}
`;
writeFileSync(join(OUT, 'llms.txt'), llms);
const ex = TOOLS.find((t) => t.name === 'maas_brutten_nete');
layout({
  path: '/yapay-zeka/', title: `${SITE.name} API ve MCP: Yapay Zekâ İçin Hesaplama`, description: 'Hesap Çantası hesaplamalarını ChatGPT, Claude ve diğer yapay zekâ asistanlarında MCP veya REST API ile kullanın. Ücretsiz, anahtar gerekmez.',
  body: `<h1 style="margin-top:28px">Yapay zekâ asistanları ve geliştiriciler için</h1>
<p class="lead">Sitedeki tüm hesaplamalar, aynı resmî parametrelerle, makinelerin doğrudan çağırabileceği biçimde de sunulur. Ücretsizdir ve anahtar gerekmez.</p>
<h2>MCP sunucusu</h2><p>Claude, ChatGPT veya MCP destekleyen bir uygulamada <b>özel bağlayıcı</b> ekleyip şu adresi girin:</p><pre class="code">${SITE.url}/mcp</pre><p>Asistan, “50.000 TL brüt kaç net?” gibi sorularda hesaplamayı bu araçlarla yapar ve sonuçla birlikte ilgili sayfanın bağlantısını verir.</p>
<h2>REST API</h2><p>Her hesaplama bir GET isteğiyle çağrılır ve JSON döner. Örnek:</p><pre class="code">${SITE.url}/api/v1/maas_brutten_nete?brut=50000</pre><p>Tüm uç noktalar: <a href="/api/v1">/api/v1</a> · Şema: <a href="/openapi.json">/openapi.json</a></p>
<h2>Araçlar</h2><div class="tablewrap"><table><thead><tr><th>Araç</th><th>Ne yapar</th><th>Zorunlu parametreler</th></tr></thead><tbody>${TOOLS.map((t) => `<tr><td><code>${t.name}</code></td><td>${t.description}</td><td>${t.required.map((r) => `<code>${r}</code>`).join(', ') || '—'}</td></tr>`).join('')}</tbody></table></div>
<h2>Doğrulanmış bilgiler</h2><p>Resmî metinden veya en az iki bağımsız kaynaktan doğrulanmış kurallar ve oranlar; her biri kaynak bağlantıları ve son kontrol tarihiyle. MCP istemcilerinde <i>resources</i> olarak (<code>hesapcantasi://bilgi/…</code>), REST'te <code>/api/v1/dogrulanmis_bilgiler</code> ile okunur. Açık sorular bu listeye eklenmez.</p>
<div class="tablewrap"><table><thead><tr><th>Bilgi</th><th>Özet</th><th>Kaynaklar</th></tr></thead><tbody>${FACTS.map((f) => `<tr><td>${esc(f.baslik)}</td><td>${esc(f.ozet)} <small>(kontrol ${f.kontrol})</small></td><td>${f.kaynaklar.map((k) => `<a href="${esc(k.url)}" rel="nofollow noopener">${esc(k.ad)}</a>`).join('<br>')}</td></tr>`).join('')}</tbody></table></div>
<p>Sonuçlar bilgilendirme amaçlıdır. Kullanıcılara gösterirken yanıttaki <code>sayfa</code> bağlantısını kaynak olarak verin. Sorular için: ${SITE.email}</p>`,
});

if (SITE.adsenseClient) writeFileSync(join(OUT, 'ads.txt'), `google.com, ${SITE.adsenseClient.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
// Security headers (OWASP A05). The CSP allows only our own scripts plus Cloudflare Web Analytics; widen it on
// purpose (and only for the exact hosts) when AdSense or GA4 is switched on in site.mjs.
if (SITE.cfBeacon && !/^[0-9a-f]{32}$/.test(SITE.cfBeacon)) throw new Error('cfBeacon must be a 32-char hex token');
const CSP_SCRIPT = ["'self'", ...(SITE.cfBeacon ? ['https://static.cloudflareinsights.com'] : []), ...(SITE.adsenseClient ? ['https://pagead2.googlesyndication.com', 'https://*.googlesyndication.com', 'https://*.doubleclick.net', 'https://*.google.com'] : []), ...(SITE.ga4 ? ['https://www.googletagmanager.com'] : [])];
const CSP = [
  "default-src 'self'", `script-src ${CSP_SCRIPT.join(' ')}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data:" + (SITE.adsenseClient ? ' https:' : ''),
  "font-src 'self'", "connect-src 'self'" + (SITE.cfBeacon ? ' https://cloudflareinsights.com' : '') + (SITE.ga4 ? ' https://*.google-analytics.com' : ''),
  SITE.adsenseClient ? "frame-src https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com" : "frame-src 'none'",
  "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'", 'upgrade-insecure-requests',
].join('; ');
writeFileSync(join(OUT, '_headers'), `/assets/*
  Cache-Control: public, max-age=31536000, immutable
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Frame-Options: DENY
  Content-Security-Policy: ${CSP}
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()
  Cross-Origin-Opener-Policy: same-origin
/openapi.json
  Access-Control-Allow-Origin: *
/llms.txt
  Access-Control-Allow-Origin: *
`);

if (seoErrors.length) { console.error(`SEO length check failed (${seoErrors.length}):\n` + seoErrors.join('\n')); process.exit(1); }
console.log(`Built ${pageCount - 1} pages (${pages.length} indexable) → dist/`); // -1: the 404 page
