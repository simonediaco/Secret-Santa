# Secret Santa · Documentazione

Sito mobile-first per fare il Secret Santa in famiglia o tra amici. Ogni gruppo è descritto da un file: al primo avvio il sito crea da solo persone, password, coppie e regole.

> Questo file descrive il sito com'è ora. Gli altri documenti in `docs/` raccontano la prima versione (iscrizioni aperte, cellulare, voto della quota) e restano solo come storico.

## Come funziona

1. L'admin manda a ciascuno nome e password da `/admin` (messaggio WhatsApp già pronto).
2. Si entra con **nome e password**. Maiuscole nel nome e spazi attorno non contano.
3. Le **preferenze sono obbligatorie**: almeno due interessi oppure un'idea scritta.
4. Si aspetta. Quando l'admin preme **«Fai il Secret Santa»**, le pagine aperte passano da sole alla rivelazione.
5. Si preme «Scopri chi è», si scopre il nome e si vedono le sue preferenze.

## Il file del gruppo

Si parte da `gruppi/esempio.json`. I file veri (`gruppi/famiglia.json`, `gruppi/amici.json`…) restano fuori da git, perché contengono nomi di persone: sul server vanno copiati a mano.

| Campo | Cosa contiene |
|---|---|
| `nome` | Nome del gruppo, nel titolo e in fondo alle pagine (2–20 caratteri) |
| `targa` | Facoltativo. La scritta sulla base della palla di neve, fino a 30 caratteri. Se manca: nome e anno, «FAMIGLIA ✦ 2026» |
| `scambio` | Data e ora italiane in cui si aprono i regali: `"2026-12-25 10:00"` |
| `budget_massimo` | Euro, numero intero |
| `abbigliamento` | Facoltativo. Completa «Si entra esclusivamente…»; `*così*` per il corsivo. Se manca, la regola sparisce |
| `interessi` | Facoltativo. Le voci da toccare nelle preferenze; se manca si usano quelle standard |
| `admin` | Chi vede `/admin`: una delle persone |
| `persone` | Almeno 3 nomi, tutti diversi |
| `coppie` | Chi non si può pescare, in nessuno dei due sensi: `[["Anna", "Bruno"]]` |

Il file si legge **solo al primo avvio**, con il database vuoto. Se c'è un errore il sito non parte e il log dice cosa correggere. Dopo:

- persone e coppie si cambiano da `/admin`, fino all'estrazione;
- nome, targa, data, budget, abbigliamento e interessi si cambiano solo ripartendo da zero: si corregge il file, poi `docker compose down -v` (**cancella tutti i dati e le password**) e di nuovo `up`.

## Avvio con Docker Compose

```bash
cp gruppi/esempio.json gruppi/famiglia.json    # poi metti persone, coppie, data…
cp .env.example .env                           # GRUPPO=famiglia, SECRET, DB_PASSWORD, BASE_URL
docker compose up -d --build                   # http://localhost:3000
docker compose logs app | grep "primo accesso" # nome e password dell'admin
```

- I dati stanno nel volume `gruppo-pg`.
- Cambiare `SECRET` costringe tutti a rientrare; i dati restano.
- Le migrazioni nuove si applicano da sole. Per cambiare lo schema si aggiunge un file in `migrations/`; quelli già applicati non si modificano.

### Un secondo gruppo, in contemporanea

Un altro file `.env` con `GRUPPO`, `PORT`, `DB_PORT`, `BASE_URL`, `SECRET` e `DB_PASSWORD` suoi, e un nome di progetto diverso (`-p`): i due database restano separati.

```bash
docker compose -p santa-amici --env-file .env.amici up -d --build
```

I due siti devono avere indirizzi diversi (due sottodomini): sullo stesso indirizzo si scambierebbero l'accesso.

## Online, su un sottodominio

1. DNS: record `A` per il sottodominio verso l'IP del server.
2. `.env` sul server: `BASE_URL=https://…`, `TRUST_PROXY=1`, `PORT=127.0.0.1:3010` (una porta libera), `SECRET` e `DB_PASSWORD` nuovi. Se 5433 è occupata, cambia `DB_PORT`.
3. `gruppi/<GRUPPO>.json` copiato sul server.
4. Reverse proxy: HTTPS per il sottodominio, verso `127.0.0.1:3010`. Deve passare `Host` e `X-Forwarded-For`.

## Decisioni

| Tema | Scelta |
|---|---|
| Estrazione | Solo dal pulsante dell'admin. Nessuno pesca sé stesso o la propria coppia, nessuno scambio reciproco. «Annulla e rifai» cancella gli abbinamenti e conserva password e preferenze |
| Persone | Si aggiungono e si tolgono da `/admin`, solo prima dell'estrazione |
| Password | Quella generata si legge in `/admin`. Quando la persona ne sceglie una sua resta solo l'hash: l'admin può solo crearne una nuova |
| Abbinamenti | In busta chiusa anche per l'admin; si apre con una conferma. Non compaiono mai nel registro attività |
| Preferenze | Le leggono chi fa il regalo e l'admin |

## Sviluppo

```bash
npm install
docker compose up -d db    # solo il database
npm run dev                # usa GRUPPO e DATABASE_URL da .env
npm test                   # i test sul database usano uno schema temporaneo
node scripts/flow.mjs http://localhost:3000 /tmp/shots <admin> <password>   # percorso completo in Chrome: MODIFICA I DATI
```

Codice: `server.js` (HTTP) → `lib/santa.js` (regole e registro attività) → `lib/repo.js` (SQL) → PostgreSQL. File del gruppo: `lib/group.js`. Testi: `content/it.json`.
