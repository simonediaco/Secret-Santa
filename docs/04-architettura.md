# 04 · Architettura

Aggiornata al 4 dicembre 2026: iscrizione con cellulare e password, database PostgreSQL.

## Stack

| Livello | Scelta | Motivo |
|---|---|---|
| Server | **Node 22+ / Express 5** | Un solo servizio per pagine e azioni |
| Pagine | **HTML generato dal server** (`views/`), form classici con POST → redirect | Funziona su qualunque telefono, anche se il JS fallisce; niente build |
| Interattività | JS a moduli ES, **GSAP** (SplitText, Physics2D) da `node_modules` | CSP `script-src 'self'` |
| 3D | **three.js** da `node_modules` | La palla di neve con le palline-nome e la fisica |
| Dati | **PostgreSQL 16** (servizio `db` in Compose) con driver `pg` | Database vero e stabile, vincoli e transazioni, lock di riga per l'estrazione, ispezionabile con qualsiasi client |
| Migrazioni | File SQL numerati in `migrations/`, applicati all'avvio | Lo schema evolve senza cancellare i dati |
| Password | `scrypt` di Node con sale casuale | Nessuna libreria esterna |
| Testi | `content/it.json` | Si modificano con ChatGPT senza toccare il codice |
| Deploy | **Docker Compose** (utente non-root, healthcheck), HTTPS dal reverse proxy | |

## Cartelle

```
secret-santa/
├─ content/it.json          # tutti i testi visibili
├─ data/edizione.json       # date e quote: lette solo al primo avvio
├─ migrations/001_schema.sql # schema del database (migrazioni versionate)
├─ server.js                # route HTTP (nessuna query SQL qui)
├─ lib/
│  ├─ db.js                 # pool postgres, transazioni, migrazioni, seed dell'edizione
│  ├─ repo.js               # tutte le query SQL
│  ├─ auth.js               # password, cookie di sessione, CSRF
│  ├─ phone.js              # numeri di telefono in formato unico
│  ├─ santa.js              # regole: fasi, iscrizioni, quota, estrazione, registro attività
│  └─ draw.js               # algoritmo di estrazione
├─ views/                   # pagine (layout, partecipante, admin)
├─ public/                  # css, js (app + globo three.js), immagini
├─ scripts/                 # flow.mjs e shot.mjs: screenshot con Chrome
├─ test/                    # test estrazione e account
├─ extra/statuine/          # avatar 3D rimandati (non serviti)
└─ Dockerfile, docker-compose.yml
```

## Dati (PostgreSQL)

Lo schema completo, commentato, è in [`migrations/001_schema.sql`](../migrations/001_schema.sql).

```
members        id, name (unica senza distinguere maiuscole), phone (unico, solo cifre), password_hash,
               must_change, session_version, created_at, last_login_at
editions       id, year, signup_deadline, draw_at, exchange_at, budget_options int[], budget_default,
               no_reciprocal, drawn_at, draw_error              CHECK chiusura ≤ estrazione < scambio
participations (edition_id, member_id), status, budget_vote, hints jsonb, assignment_seen_at,
               gift_bought, gift_wrapped, joined_at, updated_at
exclusions     (edition_id, a, b)  a < b, vale nei due sensi
assignments    (edition_id, giver_id), recipient_id unico per edizione, CHECK giver ≠ recipient
events         id, at, type, edition_id, actor_id, subject_id, data jsonb   ← registro attività
schema_migrations  version, applied_at
```

- Livelli: `server.js` (HTTP) → `lib/santa.js` (regole, registro) → `lib/repo.js` (SQL) → Postgres.
- Il profilo (`members`) è permanente; l'adesione (`participations`) vale per un anno. L'anno prossimo si crea una nuova `edition`: chi rientra vede «Bentornato, quest'anno ci sei?».
- **Estrazione:** in transazione, con `SELECT … FOR UPDATE` sulla riga dell'edizione. Due richieste nello stesso istante non producono due estrazioni (c'è un test).
- **Integrità nel database, non solo nel codice:** nessun autoregalo (`CHECK`), un destinatario per persona (`UNIQUE`), chi è stato estratto non si può cancellare (`ON DELETE RESTRICT`), nomi e telefoni unici.
- **Registro attività** (`events`): ogni azione che cambia qualcosa scrive un evento. `data.nome` conserva il nome anche se la persona viene cancellata. Gli abbinamenti non vengono mai scritti nel registro.
- **Migrazioni:** all'avvio l'app applica i file `migrations/NNN_*.sql` non ancora in `schema_migrations`, in una transazione e con un advisory lock. Un file già applicato non si modifica mai.

## Accesso e sicurezza

- **Un solo link pubblico** (`BASE_URL`). Senza sessione si vede la landing: titolo, globo con i nomi di chi è già dentro, «Mi iscrivo» / «Sono già iscritto».
- **Iscrizione** (`/registrati`, solo a iscrizioni aperte): nome, cellulare e password (almeno 4 caratteri).
  - Il nome viene ripulito: spazi, maiuscole, solo lettere.
  - Il telefono viene normalizzato: `333 123 4567`, `+39…` e `0039…` sono lo stesso numero.
  - Nome già usato → «aggiungi l'iniziale del cognome». Numero già usato → «entra con la tua password».
  - L'iscrizione equivale all'adesione all'edizione.
- **Accesso** (`/accedi`): cellulare + password. Il messaggio d'errore è unico («numero o password sbagliati») e i tempi sono uguali anche per numeri inesistenti. Rate limit: 15 tentativi falliti ogni 15 minuti per IP; i riusciti non contano, così una famiglia sullo stesso wifi non si blocca.
- **Password dimenticata:** il link apre WhatsApp verso `ADMIN_PHONE` con un messaggio pronto. Da `/admin`, «Reimposta password» genera un **codice di 6 cifre**:
  - il codice è mostrato una volta sola, con il bottone per mandarlo su WhatsApp alla persona;
  - le sessioni aperte della persona si chiudono;
  - al primo accesso deve scegliere una password nuova.
- **Sessione:** cookie `santa` = `id.session_version.firma HMAC` (`httpOnly`, `SameSite=Lax`, `Secure` in produzione, 120 giorni). Cambiare password o ricevere un codice incrementa `session_version` e chiude le altre sessioni.
- **CSRF:** ogni POST controlla che l'`Origin` sia il sito stesso. Da loggati serve anche un token legato alla sessione.
- **Admin:** è admin chi ha il numero `ADMIN_PHONE` (variabile d'ambiente, non nel database). `/admin` per gli altri risponde 404.
- L'admin vede tutto (telefoni, voti, indizi, stato). Gli **abbinamenti** sono dietro «Apri la busta» con conferma, perché Simone partecipa: guardandoli si rovina la sorpresa.
- I partecipanti non vedono mai telefoni, voti dei singoli, abbinamenti altrui o chi ha rinunciato.
- `helmet` con CSP stretta (`script-src 'self'` + hash dell'importmap), `noindex` ovunque, `robots.txt` che blocca tutto. In produzione `SECRET` deve avere almeno 32 caratteri.

## Fasi e orari

- Fuso `Europe/Rome`. Le date stanno in `editions`.
- La fase è **calcolata** dalla data corrente più lo stato: dopo `signup_deadline` le iscrizioni sono chiuse anche se nessuno ha toccato nulla.
- **Estrazione:** parte da sola alla prima richiesta dopo `draw_at` (oppure con «Estrai ora» dell'admin dopo la chiusura). Gira in una transazione con lock di riga sull'edizione che ricontrolla lo stato, quindi è idempotente. Non serve un cron.

## Algoritmo di estrazione (`lib/draw.js`)

1. Partecipanti = adesioni `confermata` alla chiusura. Se sono meno di 2 → errore leggibile per l'admin.
2. Vincoli: nessuno a sé stesso; esclusioni simmetriche (coppie); niente scambio reciproco A↔B quando i partecipanti sono più di 2.
3. **Controllo di fattibilità** prima di salvare (backtracking): se i vincoli sono impossibili, l'admin vede «Vincoli impossibili: togli un'esclusione» senza abbinamenti.
4. Ricerca casuale con `crypto.randomInt` (permutazione mescolata + backtracking).
5. Salvataggio in transazione e stato `estratta`. Una seconda chiamata non fa nulla.
6. **Rinuncia tardiva di X:** chi regalava a X ora regala al destinatario di X; X esce. Se diventa un auto-assegnamento (caso a 2), serve un intervento manuale con avviso. L'admin preme il bottone e non vede i nomi; chi regalava a X rivede la schermata «scuoti il globo» con il nuovo nome.

Test automatici (`npm test`): 2, 3…25 partecipanti, esclusioni fattibili e impossibili, casualità, famiglia reale con coppie escluse, due estrazioni concorrenti, rinuncia tardiva, vincolo anti-autoregalo nel database.

## Globo (frontend 3D)

- Un solo `WebGLRenderer` per globo, pixel ratio limitato a 2, il 3D si carica dopo il contenuto.
- Palline cromate/iridescenti con il nome su texture canvas, fisica semplice (gravità, vetro, albero, urti), brillantini in un unico `Points` con shader.
- Senza WebGL resta un globo in CSS con i nomi: tutte le pagine funzionano anche così.
