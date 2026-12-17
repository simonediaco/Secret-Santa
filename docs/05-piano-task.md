# 05 · Piano e task

Calendario proposto (da approvare). Oggi è **giovedì 3 dicembre 2026**.

| Data | Traguardo |
|---|---|
| gio 3 – ven 4 | Fase 0: prova statuine + scheletro |
| sab 5 | Fase 1 completa, test con 2 familiari |
| **dom 6 sera** | **Lancio: invio link** |
| mer 9 | Fase 1.5: «Personalizza la tua statuina» (novità da annunciare) |
| ven 11 | Fase 2 pronta (estrazione + rivelazione) |
| **sab 12, 23:59** | **Chiusura iscrizioni** |
| **dom 13 (Santa Lucia)** | **Estrazione** |
| entro gio 17 | Fase 3: missione regalo, promemoria scambio |
| 24/25 dic | Scambio |

Legenda: **[C]** = Claude · **[S]** = Simone · **[G]** = Simone con ChatGPT

## Aggiornamento 4 dicembre: dove siamo e cosa manca

Le fasi qui sotto sono il piano originale (con statuine e link personali). Il punto di partenza ora è questo.

**Fatto [C]**
- [x] Grafica "trash moderno" con palla di neve 3D e palline-nome.
- [x] Database PostgreSQL con migrazioni, livello dati unico e registro attività. Iscrizione con nome, cellulare e password; rientro con cellulare e password.
- [x] Link unico per i gruppi. Nomi doppi gestiti con l'iniziale del cognome.
- [x] Flusso completo: quota, indizi, globo sigillato, estrazione automatica, rivelazione, missione regalo.
- [x] Pannello admin completo:
  - iscritti con telefono, voti e indizi;
  - reimposta password con codice, rimuovi, iscrivi tu qualcuno;
  - esclusioni, date, busta con gli abbinamenti, messaggi per i gruppi.
- [x] Docker Compose; test automatici su estrazione e account.

**Da fare**
- [ ] [S] Mettere in `.env` il tuo cellulare (`ADMIN_PHONE`), `SECRET` e `BASE_URL`; iscriverti per primo.
- [ ] [S] Deploy sul sottodominio con HTTPS (reverse proxy + `TRUST_PROXY=1`).
- [ ] [G] Testi definitivi con ChatGPT (vedi [06-per-chatgpt.md](06-per-chatgpt.md)).
- [ ] [S] Prova vera con 2 familiari (uno over 65) prima di mandare il link nei gruppi.
- [ ] [S] Confermare quota e date; impostare le esclusioni delle coppie da `/admin`.
- [ ] [C+S] **Evento dell'estrazione**: idea da progettare insieme. Es. videochiamata WhatsApp, Simone preme un bottone e tutti i telefoni si scuotono insieme.
- [ ] [C] Backup automatico del database (`pg_dump` giornaliero), da decidere.

---

## Fase 0 · Prova statuine e scheletro (3–4 dic)

- [x] [S] Approvare questi documenti e le decisioni aperte (README)
- [x] [C] 3 personaggi d'esempio inventati (nonno, zia, cugino) in `data/esempi.json`
- [ ] [G] Schede JSON di **3 familiari veri** molto diversi (formato in [03-statuine.md](03-statuine.md))
- [x] [C] Setup progetto: Express, font, GSAP e three.js serviti in locale (`content/it.json` in fase 1)
- [x] [C] Motore statuine: 5 visi, 4 occhi, 12 capigliature, 5 barbe, 6 occhiali, pigiami/maglioni con 8 fantasie, 7 accessori, 6 animazioni + cappello da iscritto
- [x] [C] Pagina di prova `/lab`: statuine in fila e nel globo, primo piano, editor dei tratti, copia JSON
- [x] [C] Primo globo di neve: vetro, base, villaggio, neve, «Scuoti» e tieni premuto
- [ ] [S] **Verdetto: li riconosci?** → lista di correzioni

**Fatto quando:** riconosci le 3 persone e la pagina gira fluida sul tuo telefono e su uno vecchio.

## Fase 1 · Iscrizioni (entro sab 5, lancio dom 6)

> Aggiornamento 4 dic: backend, flusso, admin, estrazione, rivelazione e Docker sono **fatti** (anticipate anche le fasi 2 e 3). Avatar rimandati. Restano: testi con ChatGPT, deploy, test con familiari veri, esclusioni reali.

Backend
- [ ] [C] DB SQLite: schema, migrazioni, import da `data/family.json`, validazione contro `avatar-schema.json`
- [ ] [C] Link personali: generazione token, `/e/<token>` → sessione → redirect, rigenerazione
- [ ] [C] Fasi calcolate dalle date (fuso Europe/Rome), blocco server-side dopo la scadenza
- [ ] [C] Adesione / rinuncia, voto quota, indizi: salvataggio e modifica fino alla scadenza
- [ ] [C] Sicurezza: helmet/CSP, CSRF, rate limit, cookie firmati, noindex, nessun dato sensibile nelle risposte

Frontend
- [ ] [C] Pagina pubblica generica (senza dati di famiglia) + «Non trovo il mio link»
- [ ] [C] Percorso guidato: Ciao → Ci sei? → Quota → Indizi → Fatto (funziona anche senza JS)
- [ ] [C] Casa con globo: statuine degli iscritti, countdown, luci che aumentano con le adesioni
- [ ] [C] Animazione «entra nel globo» all'iscrizione; `prefers-reduced-motion`
- [ ] [C] Fallback PNG per telefoni senza WebGL (script snapshot)

Admin
- [ ] [C] `/admin`: date, tabella stati (senza abbinamenti), esclusioni
- [ ] [C] Bottoni «Invia link» (`wa.me` + testo), «Rigenera link», «Segna come inviato»
- [ ] [C] Messaggi di gruppo pronti con «Copia» / «Condividi»

Contenuti
- [ ] [G] Tutte le schede statuina dei familiari
- [ ] [G] Testi di `content/it.json` (chiavi e limiti in [06-per-chatgpt.md](06-per-chatgpt.md))
- [ ] [S] Numeri di telefono per i link individuali (restano fuori dal repository)
- [ ] [S] Coppie da escludere

Rilascio
- [ ] [C] Docker + deploy + HTTPS + backup giornaliero del DB
- [ ] [C] Controllo in browser: 393px, browser in-app di WhatsApp (iOS e Android), Safari, Chrome; screenshot di ogni schermata
- [ ] [S] Test con 2 familiari reali (uno over 65), correzioni
- [ ] [S] Invio dei link su WhatsApp

**Fatto quando:** una persona che non ha mai visto il sito apre il link e si iscrive in meno di un minuto senza chiedere aiuto.

## Fase 1.5 · Personalizza la statuina (entro mer 9)

- [ ] [C] Editor: una schermata per gruppo (capelli, viso, occhiali e barba, vestiti, accessorio), anteprima 3D live, salva, **ripristina originale**
- [ ] [C] Salvataggio in `figurine_custom_json`, validato lato server
- [ ] [G] Messaggio di gruppo «Novità: ora puoi vestire la tua statuina»

## Fase 2 · Estrazione e rivelazione (entro ven 11)

- [ ] [C] `lib/draw.js` con test automatici (vedi [04-architettura.md](04-architettura.md))
- [ ] [C] Estrazione automatica alla prima richiesta dopo `draw_at` + «Estrai ora» per l'admin; controllo di fattibilità dei vincoli
- [ ] [C] Globo appannato e sigillato tra chiusura ed estrazione
- [ ] [C] **Rivelazione:** tieni premuto / «Scuoti» → tempesta → resta il destinatario → indizi, quota finale, data scambio, «Nascondi»
- [ ] [C] Calcolo quota finale (regola approvata) e visualizzazione
- [ ] [C] Rinuncia tardiva gestita dall'admin senza vedere gli abbinamenti
- [ ] [C] Prova generale su un DB di test con tutta la famiglia finta
- [ ] [G] Messaggio «Estrazione fatta: apri il tuo link»

## Fase 3 · Verso lo scambio (entro gio 17)

- [ ] [C] Checklist «Comprato / Impacchettato» e pacco che cresce nel globo
- [ ] [C] Contatore anonimo per l'admin («7 regali su 10 pronti») + promemoria pronti per chi non ha visto l'estrazione o non ha il regalo
- [ ] [C] Countdown allo scambio
- [ ] [G] Messaggi promemoria

## P2 · Se avanza tempo / Natale 2027

- [ ] Svelamento finale da mostrare in TV la sera dello scambio (solo se concordato)
- [ ] Domande anonime al destinatario («Che taglia porti?»)
- [ ] Archivio edizioni + «Nuova edizione» dal pannello
- [ ] Gestione familiari dal pannello, guardaroba sbloccabile, mascotte, suoni
