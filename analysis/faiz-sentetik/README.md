# Sentetik Türkiye

"Faiz indirilmeseydi ne olurdu?" yazısının analizi. Gerekenler: Python (numpy, pandas; test için scipy ve Node).

```bash
python fetch_data.py   # BIS verisini indirir, panel.csv'yi kurar
python run.py          # tahminler ve sınamalar: results.json ve viz/faiz-sentetik/data/panel.json
python test.py         # simüle veride doğrulama, Python/JS karşılaştırması
```

`raw/` klasörü doluysa veriler yeniden indirilmez; güncel sürüm için klasörü silin.
