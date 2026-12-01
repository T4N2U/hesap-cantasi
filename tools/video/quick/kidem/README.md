# Kıdem tazminatı tavanı Ocak 2027: quick Short (publish 12 Jan 2027)
Template built 1 Dec 2026. The card still shows the Temmuz–Aralık 2026 tavan (73.729,84 ₺, from PARAMS.kidemTavan) with an ÖRNEK watermark.
When the official Ocak 2027 tavan is published (early January, with the memur katsayısı; confirm from the official source or two reliable sources):
1. Add the new period to PARAMS.kidemTavan with its source, run tests, build, push.
2. In kidem-tavani-2027.json set big to the new figure, big_label "1 Ocak – 30 Haziran 2027 tavanı", after ["Ocak 2027", <new>], before ["Tem–Ara 2026", "73.729,84"], replace the second bullet with the increase, set sample false.
3. python3 ../render.py kidem-tavani-2027.json kidem-tavani-2027.mp4
