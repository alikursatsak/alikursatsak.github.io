# Fark-içinde-farklar simülatörü

"Bütün etkiler artı, tahmin eksi" yazısının sınaması. Hesap `viz/fark-simulatoru/model.js` içinde, tarayıcıda yapılır.
Gerekenler: Node ve R (fixest, bacondecomp, did).

```bash
node export.mjs   # 12 senaryoda gürültülü veri üretir (out/)
Rscript check.R   # TWFE, Goodman-Bacon ve Callaway–Sant'Anna sonuçlarını R paketleriyle karşılaştırır
```
