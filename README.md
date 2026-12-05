# Kişisel akademik site (Quarto, Türkçe + İngilizce)

## Yapı
- `tr/` Türkçe site, `en/` İngilizce site (her biri ayrı Quarto projesi)
- `shared/` ortak tema (`theme.scss`, `theme-dark.scss`), yazı tipi ve dil yönlendirme sayfası
- `build.sh` iki dili derleyip `_site/` klasörüne koyar (`_site/tr`, `_site/en`, kökte dil yönlendirmesi)

## Gerekenler
- [Quarto](https://quarto.org/docs/get-started/) (1.5 veya üstü)
- Kodları çalıştırıp çıktısını göstermek istersen: Python (jupyter), R (knitr/rmarkdown) veya Julia (QuartoNotebookRunner)

## Derleme ve önizleme
```bash
./build.sh                 # tüm siteyi _site/ içine derler
quarto preview tr          # Türkçe siteyi canlı önizleme
quarto preview en          # İngilizce siteyi canlı önizleme
```

## Yeni ders notu eklemek
1. Ders klasörü: `tr/ders-notlari/<ders-adi>/index.qmd` (örnek: `ornek-ders/index.qmd`)
2. Haftalık not: aynı klasöre `02-konu-adi.qmd` gibi numarayla başlayan bir dosya, başına `title` ve `date` yaz.
3. İngilizcesi için aynısını `en/lecture-notes/...` altına koy.

Kodun sadece görünmesi için ```` ```python ```` kullan. Çalışıp çıktısının da görünmesi için ```` ```{python} ````, ```` ```{r} ```` veya ```` ```{julia} ```` kullan. `freeze: auto` açık: kod sadece dosya değişince yeniden çalışır ve sonuçlar `_freeze/` klasöründe saklanır, bu klasörü de yayınla (git'e ekle).

Bir notta yalnızca tek motor kullan (Python, R veya Julia). Aynı konuyu üç dilde sekmeli göstermek için örnek nottaki `panel-tabset` yapısını kullan.

## Yeni yazı eklemek
`tr/yazilar/posts/YYYY-AA-GG-baslik/index.qmd` oluştur; başına `title`, `date`, `description`, `categories` yaz. İngilizcesi `en/writing/posts/...`.

## Yayınlar ve özgeçmiş
- `tr/yayinlar.qmd`, `en/publications.qmd` içinde yorum satırına alınmış şablon var.
- PDF özgeçmişi `tr/files/cv.pdf` ve `en/files/cv.pdf` olarak koy.

## RSS
Site adresi belli olunca her iki `_quarto.yml` içine `site-url:` ekle . Bu depoda ayarlı: https://aliksak.github.io/alikursatsak/

## Yayın
`main` dalına her gönderimde (push) GitHub Actions siteyi derleyip GitHub Pages'e yükler: https://aliksak.github.io/alikursatsak/
Çalıştırılan kod içeren notlar için önce bilgisayarında `./build.sh` (veya `quarto render tr`) çalıştırıp oluşan `_freeze/` klasörlerini de gönder; sunucuda Python/R/Julia kurulu değil.
