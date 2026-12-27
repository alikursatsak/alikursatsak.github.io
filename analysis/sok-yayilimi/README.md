# Şok ekonomide nasıl yayılır?

Aynı adlı yazının analizi. Gerekenler: Python (numpy, xlrd; test için Node).

TÜİK Veri Portalı'ndan "Arz ve Kullanım Tabloları, Girdi-Çıktı Tabloları, 2023" bülteninin yurt içi üretim ve ithalat girdi-çıktı tablolarını (.xls) `raw/` klasörüne koyun, sonra:

```bash
python build.py   # viz/sok-yayilimi/data/io2023.json ve results.json
python test.py    # modeli sınar, Python/JS karşılaştırması
```
