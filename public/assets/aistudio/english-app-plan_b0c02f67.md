# English Söz Proqramı: 10 hissəli plan

**Proqramın adı (təklif):** WordBrick
**Məqsəd:** Analitik üçün İngilis sözlərini kartlar, təkrar sistemi, kərpic cümlə və kölgə məşqi ilə öyrətmək.
**Texnologiya:** Python, Pandas, CSV, Streamlit (brauzerdə işləyir, telefonda da açılır).

## Necə işləyək?

- Hər hissə ayrıca bir gündür (hər biri 1-2 saat).
- Bir hissə işləmirsə, növbətiyə keçmə.
- Hər hissənin sonunda **Yoxlama** var. Yoxlama keçəndə hissə bitib.
- Kodu kopyalama. Hər sətri oxu, sonra özün yaz.

---

## Hissə 1. Məqsəd və sərhəd

**Niyə lazımdır?** Nə quracağını əvvəlcədən bilməsən, proqram böyüyür və yarımçıq qalır.

**Addımlar**
1. Bir cümlə yaz: "Proqram ___ üçün ___ edir."
2. İlk versiya (MVP) üçün yalnız bunlar olsun: söz kartı, test, təkrar sistemi.
3. Sonraya saxla: səs, kərpic yoxlayıcı, dashboard.
4. 28 sözlə başla. Sonra söz əlavə edərsən.

**Çıxış:** `README.md` faylında 5 sətir: ad, məqsəd, MVP siyahısı, sonraya saxlananlar.

**Yoxlama:** Başqa adama 1 dəqiqəyə izah edə bilirsən?

**Tipik səhv:** Hər şeyi birdən qurmaq istəmək.

---

## Hissə 2. Məlumat modeli

**Niyə lazımdır?** Proqram məlumatla işləyir. Cədvəl düzgün olmasa, sonra hər şey çətinləşir.

**Cədvəl: `words`**

| Sütun | Mənası |
|---|---|
| id | sıra nömrəsi |
| word | İngilis sözü |
| az | Azərbaycan mənası |
| example | İngilis cümləsi |
| example_az | cümlənin tərcüməsi |
| box | təkrar qutusu (1-5) |
| next_review | növbəti təkrar tarixi |
| correct | düzgün cavab sayı |
| wrong | səhv cavab sayı |

**Yoxlama:** Bir sözü kağızda bu 9 sütunla yaza bilirsən?

**Tipik səhv:** Bir sütunda iki məlumat yazmaq (məsələn, `az` içində cümlə).

---

## Hissə 3. Söz bazası (CSV)

**Niyə lazımdır?** CSV faylı ən sadə "verilənlər bazası"dır. Pandas ilə asan oxunur.

**Addımlar**
1. `data/words.csv` faylı yarat.
2. 28 sözü əlavə et.
3. `box=1`, `correct=0`, `wrong=0` yaz. `next_review` üçün bugünün tarixini yaz.

```csv
id,word,az,example,example_az,box,next_review,correct,wrong
1,resilient,dözümlü,A resilient company survives a hard year.,Dözümlü şirkət çətin ili keçir.,1,2026-10-21,0,0
2,gather,toplamaq,We gather feedback every month.,Hər ay rəy toplayırıq.,1,2026-10-21,0,0
```

**Yoxlama:** Python-da `pd.read_csv("data/words.csv")` yazanda 28 sətir çıxır?

**Tipik səhv:** Azərbaycan hərflərində (ə, ı, ş) problem olması. Faylı həmişə **UTF-8** ilə saxla.

---

## Hissə 4. Layihə qurulumu

**Niyə lazımdır?** Səliqəli qovluq sonra səhv axtarmağı asanlaşdırır.

```
wordbrick/
  app.py
  data/words.csv
  logic.py
  requirements.txt
  README.md
```

**Addımlar**
1. Qovluğu yarat.
2. Virtual mühit qur: `python -m venv venv`
3. Aktiv et. Windows: `venv\Scripts\activate`
4. `requirements.txt` içinə yaz: `streamlit`, `pandas`, `gTTS`
5. Quraşdır: `pip install -r requirements.txt`
6. Git repo yarat: `git init`

**Yoxlama:** `streamlit hello` komandası brauzerdə səhifə açır?

**Tipik səhv:** Virtual mühiti aktiv etməyi unutmaq.

---

## Hissə 5. Təkrar alqoritmi (Leitner qutuları)

**Niyə lazımdır?** Bildiyin sözü az, bilmədiyini çox təkrar etmək yadda saxlamağı artırır.

**Qayda**

| Qutu | Növbəti təkrar |
|---|---|
| 1 | 1 gün sonra |
| 2 | 2 gün sonra |
| 3 | 4 gün sonra |
| 4 | 7 gün sonra |
| 5 | 14 gün sonra |

Düzgün cavab olsa, söz növbəti qutuya keçir. Səhv olsa, 1-ci qutuya qayıdır.

**`logic.py`**
```python
from datetime import date, timedelta

INTERVALS = {1: 1, 2: 2, 3: 4, 4: 7, 5: 14}

def update_card(row, is_correct):
    if is_correct:
        row["box"] = min(row["box"] + 1, 5)
        row["correct"] += 1
    else:
        row["box"] = 1
        row["wrong"] += 1
    row["next_review"] = date.today() + timedelta(days=INTERVALS[row["box"]])
    return row

def due_words(df):
    today = date.today().isoformat()
    return df[df["next_review"] <= today]
```

**Yoxlama:** Düzgün cavabdan sonra `box` 1-dən 2-yə keçir? Səhv cavabdan sonra 1-ə qayıdır?

**Tipik səhv:** Tarixləri mətn kimi müqayisə edəndə format fərqli olur. Həmişə `YYYY-MM-DD` istifadə et.

---

## Hissə 6. Söz kartı səhifəsi

**Niyə lazımdır?** İstifadəçi sözü gördüyü və mənasını yoxladığı əsas ekrandır.

```python
import streamlit as st
import pandas as pd

df = pd.read_csv("data/words.csv")
st.title("WordBrick")

if "i" not in st.session_state:
    st.session_state.i = 0

row = df.iloc[st.session_state.i]
st.header(row["word"])

if st.button("Mənanı göstər"):
    st.write(row["az"])
    st.caption(row["example"])

if st.button("Növbəti söz"):
    st.session_state.i = (st.session_state.i + 1) % len(df)
    st.rerun()
```

**Addımlar**
1. Kodu `app.py` faylına yaz.
2. İşlət: `streamlit run app.py`
3. Yalnız vaxtı çatmış sözləri göstər: `due_words(df)` istifadə et.

**Yoxlama:** "Növbəti söz" düyməsi sözləri dəyişir?

**Tipik səhv:** `st.session_state` istifadə etməmək. Düymə basanda səhifə yenilənir və dəyər itir.

---

## Hissə 7. Test rejimi

**Niyə lazımdır?** Oxumaq yetərli deyil. Yoxlanılan söz daha yaxşı yadda qalır.

**Addımlar**
1. Bir söz seç.
2. 4 variant göstər: 1 düzgün, 3 səhv (başqa sözlərin mənası).
3. İstifadəçi seçəndən sonra `update_card` çağır.
4. CSV faylını yenidən yaz: `df.to_csv("data/words.csv", index=False)`

```python
import random

def make_options(df, correct_az):
    wrong = df[df["az"] != correct_az]["az"].sample(3).tolist()
    options = wrong + [correct_az]
    random.shuffle(options)
    return options
```

**Yoxlama:** Düzgün cavabdan sonra CSV faylında `correct` artır?

**Tipik səhv:** Eyni sözün mənasının variantlar arasında iki dəfə düşməsi. `az != correct_az` şərti bunu önləyir.

---

## Hissə 8. Kərpic cümlə yoxlayıcı

**Niyə lazımdır?** Söz yalnız cümlədə işlədəndə öyrənilir.

**Qayda:** İstifadəçi 3 cümlə yazır. Hər cümlədə söz olmalıdır. Hər cümlə əvvəlkindən uzun olmalıdır.

```python
def word_stem(word):
    last = word.split()[-1].lower()
    return last[: max(4, len(last) - 3)]

def check_bricks(word, sentences):
    stem = word_stem(word)
    messages = []
    for n, s in enumerate(sentences, start=1):
        if stem not in s.lower():
            messages.append(f"Kərpic {n}: '{word}' sözü yoxdur.")
    for n in (1, 2):
        if len(sentences[n].split()) <= len(sentences[n - 1].split()):
            messages.append(f"Kərpic {n + 1} əvvəlkindən uzun olmalıdır.")
    return messages
```

**Yoxlama:** Boş cümlə yazanda proqram xəta mesajı verir?

**Tipik səhv:** `resilient` sözü üçün istifadəçi `resilience` yazır. Kök (stem) qaydası bunu qəbul edir.

---

## Hissə 9. Kölgə üsulu və səs

**Niyə lazımdır?** Danışıq və tələffüz üçün cümləni eşitmək lazımdır.

```python
from gtts import gTTS
import io

def speak(text, slow=False):
    buf = io.BytesIO()
    gTTS(text=text, lang="en", slow=slow).write_to_fp(buf)
    return buf.getvalue()

st.audio(speak(row["example"], slow=True), format="audio/mp3")
```

**Addımlar**
1. Yavaş səs üçün `slow=True` istifadə et.
2. "1. Yavaş dinlə, 2. Birlikdə oxu, 3. Tək de" mərhələlərini əlavə et.
3. Təkrar sayğacını (3 dairə) göstər.

**Yoxlama:** Düyməni basanda səs oxunur?

**Tipik səhv:** `gTTS` internet tələb edir. Offline işləməsə, bunu README-yə yaz.

---

## Hissə 10. Statistika paneli və portfel

**Niyə lazımdır?** Bu hissə proqramı analitik portfel layihəsinə çevirir.

**Dashboard-da göstər**
- Öyrənilən söz sayı (`box >= 4`)
- Ən çətin 5 söz (`wrong` ən çox olanlar)
- Hər qutuda neçə söz var (bar chart)
- Dəqiqlik: `correct / (correct + wrong)`

```python
st.metric("Öyrənilən söz", int((df["box"] >= 4).sum()))
st.bar_chart(df["box"].value_counts().sort_index())
st.dataframe(df.sort_values("wrong", ascending=False).head(5)[["word", "wrong"]])
```

**Yayım**
1. GitHub-a yüklə.
2. `README.md` içinə ekran şəkli, texnologiyalar və işə salma addımları əlavə et.
3. Streamlit Community Cloud ilə pulsuz yayımla.
4. LinkedIn, GitHub və Upwork profilinə linki əlavə et.

**Yoxlama:** Başqa adam linki açıb proqramdan istifadə edə bilir?

**Tipik səhv:** README yazmamaq. İşə götürən adam kodu yox, README-ni oxuyur.

---

## Son yoxlama siyahısı

- [ ] 28 söz CSV-də var
- [ ] Kartlar işləyir
- [ ] Test rejimi nəticəni CSV-yə yazır
- [ ] Təkrar alqoritmi tarixləri düzgün hesablayır
- [ ] Kərpic yoxlayıcı xəta mesajı verir
- [ ] Səs işləyir
- [ ] Dashboard göstərilir
- [ ] README və GitHub hazırdır

## Növbəti versiyalar (sonra)

- Yeni söz əlavə etmə forması
- SQL və Power BI terminləri üçün ayrı söz dəstləri
- Telefon üçün PWA versiyası
- Öz səsini yazıb müqayisə etmə
