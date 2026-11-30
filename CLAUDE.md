# Printex Design – spletna stran (navodila za urejanje s Claude)

Ta repozitorij je celotna spletna stran **Printex Design**. Urejata jo dva človeka, vsak s svojim Claudom (Claude Code na claude.ai/code ali v aplikaciji).

## Kje je stran objavljena
- Javni naslov: **https://printexdesign.netlify.app** (Netlify, projekt `printexdesign`, račun info.printexdesign@gmail.com)
- Objava: Netlify je povezan s tem repozitorijem. Vsak commit na vejo `main` se samodejno objavi v nekaj minutah.
- Pred vsako spremembo naredi `git pull`, da imaš najnovejšo verzijo (stran ureja več ljudi).
- Spremembe commitaj in pushaj na `main` z jasnim opisom v slovenščini.

## Zgradba
- `site/index.html` – vsa stran v eni datoteki (HTML, CSS in JavaScript skupaj).
- `site/img/` – logotip (`logo.png`) in fotografije (`.webp`).
- `netlify.toml` – Netlify objavi samo mapo `site/` (ta datoteka z navodili ni javna).
- Stran ima podstrani, ki se preklapljajo z `#` v naslovu: `#domov`, `#nalepke`, `#table-in-napisi`, `#polepitev-vozil`, `#tisk-na-tekstil`, `#kontakt`. Vsaka je `<div class="view" data-view="…">`.
- Animacije uporabljajo knjižnico GSAP s CDN.

## Vsebina in odločitve
- Podjetje: Printex Design. V nogi piše samo »© 2026 Printex Design« (ime s.p. je bilo namenoma odstranjeno).
- Kraj (Ivančna Gorica) je bil namenoma odstranjen s strani.
- Storitev »Avtografika« je bila preimenovana v »Polepitev vozil« (star naslov `#avtografika` se samodejno preusmeri).
- Storitve (v tem vrstnem redu): **01 Nalepke, 02 Table in napisi, 03 Polepitev vozil, 04 Tisk na tekstil.**
- NE ponujamo: roll up stojal, digitalnega tiska (letaki, vizitke), 3D nalepk, 3D napisov, foto platen, reklamnih transparentov. Paketov za vozila ni.
- Kontakt: +386 51 273 304, +386 40 539 658, info@printexdesign.si (ta e-naslov je prikazan na strani).
- Družbena omrežja (ikoni desno zgoraj v glavi; na telefonu sta v glavi levo od SL | EN, ne v meniju): Instagram https://www.instagram.com/printex__design/ , Facebook https://www.facebook.com/profile.php?id=61574168273688 . Povezavi sta v `site/index.html` dvakrat (`.bar>.social` in `nav .nav-social`, ki je trenutno skrit).
- Galerija pri Polepitvi vozil: kamper (prvi), Koc gradnje, Elektro Zupančič, Hočevar, prikolica. Brez napisov na slikah; registrske tablice so zamegljene.
- Pri Polepitvi vozil je pod galerijo še razdelek **Polepitev motorjev** (`#motorji`): besedilo, pod njim galerija `.gallery.moto` z 8 slikami (4 v vrsti, na telefonu 2): Husqvarna 86, Kawasaki 604, Honda 68, KTM 233, Husqvarna 86 od blizu, Kawasaki od blizu, Honda 766, beli KTM 733.
- Začetna stran: kolaž treh slik – kamper, majice EPJ (logotipi morajo biti vidni), oranžni KTM 233.

## Oblikovanje
- Temna stran v barvah logotipa: ozadje `#100f0d`, bela `#ffffff`, turkizna `#5ec8c1`. Brez drugih barv (izjema: ikoni Instagram in Facebook sta v svojih originalnih barvah – tako je naročeno).
- Pisavi: Unbounded (naslovi), Manrope (besedilo), z Google Fonts.
- Veliki naslovi podstrani imajo turkizno senco (razred `reg`).

## Obrazec za povpraševanje
- **Glavna pot (od 30. 11. 2026): Netlify funkcija `netlify/functions/povprasevanje.mjs` na `/api/povprasevanje`.** Prejme obrazec s datotekami in ga po SMTP nabiralnika info@printexdesign.si pošlje kot e-mail s **pravimi priponkami v polni kakovosti** (Netlify Forms povezave do datotek ne delujejo). Brez npm knjižnic (lasten SMTP odjemalec).
  - Nastavitve v Netlifyju (Project configuration → Environment variables): `SMTP_HOST`, `SMTP_PORT` (465 ali 587), `SMTP_USER`, `SMTP_PASS`, neobvezno `SMTP_SECURE`, `MAIL_TO` (privzeto info.printexdesign@gmail.com), `MAIL_FROM`. Gesla ne piši v kodo.
  - Če funkcija ne deluje (npr. ni nastavljena), stran pošlje prek Netlify Forms (spodaj), nato prek Web3Forms.
  - Skupaj največ **5 MB** priponk na povpraševanje (meja Netlify funkcij je ~6 MB).
- Rezervna pot: **Netlify Forms** (obrazec `povprasevanje`). Obvestila po e-pošti na info.printexdesign@gmail.com se nastavijo v Netlifyju (Project configuration → Notifications → Form submission notifications). Vsa povpraševanja so vidna tudi v Netlifyju pod »Forms«.
- V `site/index.html` je skrit obrazec `<form name="povprasevanje" data-netlify="true" … hidden style="display:none!important">` (inline stil je nujen, ker CSS `form{display:grid}` sicer povozi `hidden`) s seznamom vseh polj. Netlify ga prebere ob objavi – **novo polje ali datoteko dodaj tudi tja**, sicer se ne shrani.
- Priloge iz oblikovalnikov (samo če je stranka v oblikovalniku kliknila »Pošlji povpraševanje«): `window.PXAttach.tekstil|nalepke|table = {on, get}`.
  - Tekstil: `predogled-spredaj|zadaj|levo|desno` (JPG predogled izdelka z dizajnom) in `slika-…` (izvirna slika stranke).
  - Nalepke: `nalepka`, table: `tabla` (izvirna datoteka stranke).
  - Priponke, ki jih stranka doda v polju »Kaj potrebujete?« (gumb »Dodaj priponko«: PDF, SVG, JPG, PNG, WEBP, HEIC, AI, EPS, TIF; največ 5): `priponka-1` … `priponka-5` (`window.PXGetAtt`, `PXClearAtt`). Gredo pred slikami iz oblikovalnikov.
  - Izvirne datotek (priponke, `slika-…`, `nalepka`, `tabla`) se pošljejo nespremenjene, v polni kakovosti, in imajo prednost; predogledi (`predogled-…`) gredo zadnji.
  - Kar ne gre zraven (nad 5 MB), je našteto v sporočilu, stranka pa dobi obvestilo, naj to pošlje na info@printexdesign.si.
- Če Netlify ne uspe (npr. v predogledu na Claudu), se besedilo pošlje prek **Web3Forms** (ključ `var W3F_KEY='…'`, javen, to je v redu) – brez slik, z opombo. Če ne uspe niti to, stranka dobi gumb »Odpri v e-pošti« in »Kopiraj sporočilo«.
- Polja: ime, **e-pošta** (obvezna, samo e-naslov – telefonske številke v obrazcu namenoma ni), »Kaj potrebujete?«. Polje e-pošte se pošlje kot `email` (Netlify) oz. `email`+`replyto` (Web3Forms), da gumb »Odgovori« odgovori naravnost stranki.
- Telefonski številki podjetja ostaneta prikazani ob obrazcu.
- Brez izbirnega seznama storitev.
- Barva besedila v tekstilu se v povpraševanju izpiše z imenom (npr. »bela (#ffffff)«), prazna besedila se izpustijo.

## Angleška različica (SL / EN)
- Stran je napisana v slovenščini. Preklop **SL | EN** je desno zgoraj v glavi (`.lang`); izbira se zapomni, povezava na angleško stran je `https://printexdesign.si/?lang=en`.
- Prevodi so v **`site/en.js`** (slovar `EN`: slovensko besedilo → angleško). Datoteka se naloži v `<head>` in ob EN zamenja besedila, tudi tista, ki jih pozneje nastavi JavaScript.
- **Ko dodaš ali spremeniš besedilo na strani, dodaj/popravi tudi prevod v `site/en.js`** (ključ = slovensko besedilo točno tako, kot je na strani). Kar ni v slovarju, ostane na angleški strani v slovenščini.
- Povpraševanje, ki ga oblikovalniki zapišejo v polje »Kaj potrebujete?«, ostane v slovenščini (bere ga Printex).

## Obiski
- Števec **GoatCounter** (brez piškotkov, ni potrebno obvestilo o piškotkih) na dnu `site/index.html`. Statistika: https://printexdesign.goatcounter.com (račun na info@printexdesign.si).
- Vsaka podstran se šteje kot svoja pot (`/nalepke`, `/tisk-na-tekstil` …), ker se podstrani menjajo z `#`.
- Netlify ima tudi svojo analitiko (Manage → Analytics), a za paket Personal hrani le 24 ur.

## Pri urejanju
- Spreminjaj samo to, kar je naročeno; ostalo pusti, kot je.
- Nove fotografije pretvori v `.webp` (širina do ~1100 px) in jih shrani v `site/img/`.
- Na fotografijah vozil zamegli registrske tablice.
- Po spremembi commitaj in pushaj; uporabniku povej, kaj si spremenil.
