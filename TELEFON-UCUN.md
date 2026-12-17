# WordBrick telefonda — Google Play olmadan

Android üçün **APK faylı** hazırlanır və GitHub-ın "Releases" səhifəsinə qoyulur.
Həmin linki istənilən adama göndərə bilərsiniz: açır, yükləyir, quraşdırır.
iPhone üçün isə sayt "Ana ekrana əlavə et" ilə proqram kimi qurulur.

AI funksiyaları (söz yaratma, cümlə yoxlama və s.) internetdəki Netlify saytı vasitəsilə işləyir,
ona görə **əvvəlcə sayt, sonra APK** qurulur.

---

## 1-ci addım. Layihəni GitHub-a yükləyin

1. https://github.com/new — yeni repo yaradın (`wordbrick-app` — artıq yaradılıb).
   - **Public** seçin: yalnız public repoda APK linki hamı üçün açıq olur.
     (Gemini açarı və imza açarı koda düşmür, onlar gizli "secrets"-də saxlanılır.)
2. Bu qovluqda PowerShell açıb yazın (`SIZIN-AD` yerinə GitHub adınızı yazın):

```powershell
git init -b main
```
```powershell
git add .
```
```powershell
git commit -m "WordBrick: telefon versiyası"
```
```powershell
git remote add origin https://github.com/memmedzadev81-max/wordbrick-app.git
```
```powershell
git push -u origin main
```

## 2-ci addım. Saytı Netlify-da yayımlayın (AI üçün)

1. https://app.netlify.com → **Add new project → Import an existing project → GitHub** → `wordbrick-app` reposunu seçin.
   Qurma ayarları `netlify.toml`-dan avtomatik oxunur, heç nə dəyişməyin.
2. **Project configuration → Environment variables** → `GEMINI_API_KEY` əlavə edin (Gemini açarınız).
3. **Deploys → Trigger deploy** ilə yenidən yayımlayın.
4. Saytın ünvanını yadda saxlayın, məs. `https://wordbrick-az.netlify.app`.
   Yoxlamaq üçün: `https://...netlify.app/api/health` açın — `"hasGeminiKey":true` görünməlidir.

## 3-cü addım. GitHub-a ayarları yazın

Repo → **Settings → Secrets and variables → Actions**:

| Harada | Ad | Dəyər |
|---|---|---|
| **Variables** sekməsi | `API_URL` | Netlify ünvanınız (məs. `https://wordbrick-az.netlify.app`) |
| **Secrets** sekməsi | `ANDROID_KEYSTORE_BASE64` | `android\keystore-base64.txt` faylının bütün mətni |
| **Secrets** sekməsi | `ANDROID_KEYSTORE_PASSWORD` | `android\keystore-password.txt` faylındakı şifrə |

> ⚠️ `android\app\wordbrick.keystore` və şifrə faylını **itirməyin** (məs. flaşkaya kopyalayın).
> Bu açar olmadan gələcək yeniləmələri köhnə proqramın üzərinə qurmaq olmur —
> telefonda proqramı silmək lazım gələr və öyrənmə tarixçəsi itər.
> Bu fayllar GitHub-a yüklənmir (`.gitignore`-dadır).

## 4-cü addım. APK-nı qurun

Repo → **Actions → Android APK → Run workflow**.
5–10 dəqiqəyə hazır olur. Sonra repo → **Releases** → `WordBrick.apk`.

Həmişə ən son versiyanın daimi linki:

```
https://github.com/memmedzadev81-max/wordbrick-app/releases/latest/download/WordBrick.apk
```

Bu linki paylaşın. Kodda hər dəyişiklik `git push` edildikdə yeni APK avtomatik qurulur.

## Android telefona quraşdırma

1. Linki telefonda açın → APK yüklənir.
2. Faylı açın. "Naməlum mənbələrdən quraşdırma" icazəsi soruşulsa, **İcazə ver** deyin
   (Ayarlar → Təhlükəsizlik → Naməlum proqramlar → Chrome).
3. Play Protect xəbərdarlıq edərsə: **Daha ətraflı → Yenə də quraşdır**
   (Play Market-dən olmayan bütün proqramlar üçün bu normaldır).

## iPhone

Apple App Store-dan kənar proqram quraşdırmağa icazə vermir, amma WordBrick PWA kimi işləyir:

1. **Safari**-də Netlify ünvanını açın.
2. Aşağıdakı **Paylaş** (kvadrat və ox) düyməsi → **Ana ekrana əlavə et**.
3. Ana ekranda WordBrick ikonu yaranır — proqram kimi tam ekranda açılır, oflayn da işləyir.

(Bu üsul Android-də də işləyir: Chrome → ⋮ → **Proqramı quraşdır**.)

---

### Texniki qeydlər (nə dəyişdirildi)

- `capacitor.config.json`, `android/` — Capacitor ilə Android proqramı (ikon, açılış ekranı, mikrofon icazəsi).
- `src/main.tsx` — APK daxilində `/api/...` sorğuları `API_URL` ünvanına yönləndirilir.
- `netlify/functions/api.mts` — telefondan gələn sorğulara icazə (CORS).
- `.github/workflows/android-apk.yml` — APK-nı GitHub-da qurub Releases-ə qoyur.
- Telefonda səsli tanıma (Web Speech API) Android WebView-da məhdud ola bilər; mikrofonla qeyd işləyir.
