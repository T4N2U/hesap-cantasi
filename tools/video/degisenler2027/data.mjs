// "2027'de ne değişti?" — every figure comes from the site's engine (PARAMS) or is marked pending.
// Accuracy rule (CLAUDE.md): only official / 2-source figures; everything else says "açıklanınca güncellenecek".
// When an official figure lands in engine.js, set its item's `durum` to 'kesin' with the value, re-run, re-render.
import * as E from '../../../static/assets/engine.js';
const P = E.PARAMS;
const pct = (x) => '%' + (Math.round((x + 1e-9) * 100) / 100).toFixed(2).replace('.', ',');
const yd = P.yenidenDegerleme;
const items = [
  { konu: 'Yeniden değerleme oranı', durum: yd.kesin ? 'kesin' : 'bekleniyor', deger: yd.kesin ? pct(yd.oran) : null,
    not: 'Maktu vergi, harç ve cezalar bu oranla güncellenir', sayfa: 'hesapcantasi.com/mtv-hesaplama' },
  { konu: 'MTV artışı', durum: 'aralik', deger: `${pct(yd.oran * P.mtvYetki.alt)} – ${pct(yd.oran * P.mtvYetki.ust)}`,
    not: 'Kanunun izin verdiği aralık; kesin oran Cumhurbaşkanı kararıyla', sayfa: 'hesapcantasi.com/mtv-hesaplama' },
  { konu: 'Gelir vergisi dilimleri', durum: P.year >= 2027 ? 'kesin' : 'bekleniyor', deger: null,
    not: 'Yeni tarife tebliğle açıklanacak', sayfa: 'hesapcantasi.com/gelir-vergisi-dilimleri-2027' },
  { konu: 'Asgari ücret', durum: 'bekleniyor', deger: null, not: 'Tespit Komisyonu kararı bekleniyor', sayfa: 'hesapcantasi.com/asgari-ucret-2027' },
  { konu: 'Emekli ve memur zammı', durum: P.memurEmekli && P.memurEmekli.kesin ? 'kesin' : 'bekleniyor', deger: null,
    not: 'Aralık enflasyonu açıklanınca kesinleşir', sayfa: 'hesapcantasi.com/emekli-memur-zammi-hesaplama' },
  { konu: 'Kıdem tazminatı tavanı', durum: 'bekleniyor', deger: null, not: "Ocak'ta açıklanacak", sayfa: 'hesapcantasi.com/kidem-tazminati-hesaplama' },
];
const official = items.every((i) => i.durum !== 'bekleniyor');
console.log(JSON.stringify({ yil: yd.uygulanacakYil, official, items }));
