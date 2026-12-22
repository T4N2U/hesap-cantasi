// Single-amount pages that search engines may index. Every other amount page still works for visitors, but is
// marked noindex and left out of the sitemap and internal links, so crawling goes to the calculators and to the
// amounts people actually search for. To bring an amount back, add it here (it must be one build.mjs generates).
export const INDEXED_AMOUNTS = {
  brut: [95000],
  net: [32500, 42500, 70000],
  kira: [9000, 10000, 13000, 14000, 15000, 16000, 17000, 18000, 20000, 21000, 22000, 23000, 24000, 25000, 27000, 30000, 32000, 33000, 35000, 39000, 43000, 45000, 60000],
  kidem: [37500, 50000, 57500, 60000, 65000, 70000],
  kredi: [25000, 50000, 75000, 100000, 125000, 150000, 250000, 300000, 400000, 500000],
};
