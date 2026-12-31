<p align="center">
  <img src="docs/banner.png" alt="Telefon ekranında kayan videolar ve yanında başparmağını kaldıran küçük robot" width="100%">
</p>

<h1 align="center">Kaydır</h1>

<p align="center">
  Claude Code'a YouTube Shorts kaydırtan skill.<br>
  Videolara kendisi bakar, ne gördüğünü anlatır, beğendiğini beğenir.
</p>

<p align="center">
  <img src="https://img.shields.io/github/v/tag/uzaylikafasi/kaydir?color=E5383B&label=s%C3%BCr%C3%BCm" alt="Son sürüm">
  <img src="https://img.shields.io/badge/Linux-E5383B" alt="Linux">
  <a href="LICENSE"><img src="https://img.shields.io/badge/lisans-MIT-E5383B" alt="MIT lisansı"></a>
</p>

> [!IMPORTANT]
> YouTube ile bağlantısı yok. YouTube, hesapların otomatik kullanılmasını kısıtlayabilir. Beğenmesini istiyorsan ana hesabınla değil, ayrı bir hesapla giriş yap.

<p align="center"><a href="#neden-yaptım">Neden yaptım?</a> · <a href="#neler-yapabilirsin">Özellikler</a> · <a href="#kurulum">Kurulum</a> · <a href="#nasıl-kullanılır">Kullanım</a> · <a href="#nasıl-çalışır">Nasıl çalışır?</a> · <a href="#kullanılan-teknolojiler">Teknolojiler</a> · <a href="#geliştirme">Geliştirme</a></p>

## Neden yaptım?

Tek işi Shorts kaydırmak olan bir skill istedim. Claude videolara baksın, hoşuna gideni de kendisi beğensin. Video aramaz, indirmez, yorum yazmaz, abone olmaz.

## Neler yapabilirsin?

- `/kaydir 10` yazıp Claude'a on video kaydırtırsın.
- Her video için tek satırlık yorumunu, sonda da favorisinin bağlantısını alırsın.
- Giriş yaptıysan beğendiği videoları beğenir. Bir oturumda en çok 10 beğeni atar.
- Reklamları tanır ve beğenmez.
- Giriş yapmadan da kullanırsın, o zaman yalnız bakar ve anlatır.

## Kurulum

1. Node.js 20.10 ya da yenisi, Chromium ve ffmpeg kurulu olsun.
2. Depoyu Claude Code'un skill klasörüne indir:

   ```sh
   git clone https://github.com/uzaylikafasi/kaydir ~/.claude/skills/kaydir
   ```

3. Yeni bir Claude Code oturumu aç ve `/kaydir` yaz.

> [!NOTE]
> Tarayıcının adı `chromium` değilse yolunu `KAYDIR_TARAYICI` ile ver: `export KAYDIR_TARAYICI=/usr/bin/google-chrome`

Beğenebilmesi için bir kez, masaüstü olan bir oturumda giriş yap:

```sh
node ~/.claude/skills/kaydir/kaydir.mjs giris
```

Açılan pencerede girişi sen yaparsın, bitince pencereyi kapatırsın. Claude şifreni görmez. Oturum, günlük tarayıcından ayrı bir profilde kalır.

## Nasıl kullanılır?

Claude Code'da `/kaydir 5` yaz. Claude tarayıcıyı arka planda açar, beş videoya bakar ve böyle anlatır:

```text
1. Olimpiyat finaline gözlüksüz, sade çıkan atıcı. 👍
2. Oyun reklamı.
3. Bardağa deterjan doldurup bulaşık yıkayan biri. Güldürdü.
```

Sayı vermezsen 10 video kaydırır, en çok 30'a çıkar. Yarıda kesmek için "dur" de.

<details>
<summary>Komutları elle çalıştırmak</summary>

| Komut | Ne yapar |
|---|---|
| `ac` | Tarayıcıyı açar, ilk videoyu gösterir |
| `sonraki --izle 6` | Sonraki videoya geçer, 6 saniye bakar |
| `begen <video-id>` | Yalnız ekrandaki videoyu beğenir |
| `durum` | Bu oturumda bakılan videoları listeler |
| `giris` | Giriş penceresini açar |
| `kapat` | Tarayıcıyı kapatır, kareleri siler |

</details>

## Nasıl çalışır?

Betik görünmeyen bir Chromium açar ve Shorts sayfasında aşağı ok tuşuna basar. Her videodan üç an yakalayıp yan yana tek resim yapar. Claude bu resme, başlığa ve kanala bakıp karar verir. Sesi duymaz, o yüzden konuşmaya dayanan videoları yarım anlar.

```mermaid
flowchart LR
  A[YouTube Shorts] --> B[Görünmeyen Chromium]
  B --> C[Üç kare, başlık, kanal]
  C --> D[Claude bakar]
  D -->|beğendi| E[Beğen]
  D --> F[Sonraki video]
  E --> F
  F --> B
```

## Kullanılan teknolojiler

| Parça | Ne kullanıldı | Neden |
|---|---|---|
| Betik | Node.js | Ek paket kurmadan çalışır |
| Tarayıcı | Chromium, DevTools protokolü | Tuşa basmak ve ekran görüntüsü almak için yeter |
| Kareler | ffmpeg | Üç kareyi tek resimde birleştirir, Claude tek dosyaya bakar |
| Yönerge | `SKILL.md` | Claude Code skill'leri bu dosyadan okur |

## Geliştirme

```sh
node --check kaydir.mjs
node kaydir.mjs ac
node kaydir.mjs sonraki --izle 3
node kaydir.mjs kapat
```

YouTube sayfayı değiştirirse başlık, beğeni ya da reklam bilgisi boş gelebilir. Bakılacak yer `kaydir.mjs` içindeki `BILGI` bölümü.

Beğenme adımı henüz girişli bir hesapla denenmedi.

## Katkı ve geri bildirim

Hata ve önerileri [Issues](https://github.com/uzaylikafasi/kaydir/issues) sayfasına yaz.

## Lisans

MIT. Ayrıntı: [LICENSE](LICENSE).
