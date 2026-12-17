# Secret Santa di famiglia · Documentazione

Sito mobile-first per il Secret Santa tra noi sei: **Simo, Fabi, Vale, Checco, Robi, Mike**. Il concept è la palla di neve di famiglia, trash ma moderna: ogni persona è una pallina col proprio nome. All'estrazione si scuote il globo e una pallina sale al centro: è la persona a cui fai il regalo.

> Questo file descrive il sito com'è ora (dal 17 dicembre 2026). Gli altri documenti in `docs/` raccontano la versione precedente (iscrizioni aperte, cellulare, voto della quota) e restano solo come storico.

## Come funziona

1. Simo manda a ciascuno nome e password da `/admin` (messaggio WhatsApp già pronto).
2. Si entra con **nome e password**. Maiuscole nel nome e spazi attorno non contano.
3. Le **preferenze sono obbligatorie**: almeno due interessi oppure un'idea scritta.
4. Si aspetta davanti al globo sigillato. Quando Simo preme **«Fai il Secret Santa»**, le pagine aperte passano da sole alla rivelazione.
5. Si scuote il globo, si scopre il nome e si vedono le sue preferenze.

Regole ripetute nel sito: massimo 20 €, non dire a nessuno chi ti è capitato, si apre il 25 mattina, solo in pigiama o con un maglione di Natale brutto.

## Decisioni

| Tema | Scelta |
|---|---|
| Coppie | Vale–Mike e Checco–Robi non si pescano, in nessuno dei due sensi. Si cambiano da `/admin` prima dell'estrazione |
| Estrazione | Solo dal pulsante dell'admin. Nessuno pesca sé stesso, nessuno scambio reciproco. «Annulla e rifai» cancella gli abbinamenti e conserva password e preferenze |
| Password | Quella generata si legge in `/admin`. Quando la persona ne sceglie una sua resta solo l'hash: nessuno può leggerla, l'admin può solo crearne una nuova |
| Abbinamenti | In busta chiusa anche per l'admin; si apre con una conferma. Non compaiono mai nel registro attività |
| Preferenze | Le leggono chi fa il regalo e l'admin |

Persone, coppie, data e budget di partenza sono in `data/gruppo.json`. Viene letto **solo al primo avvio**, con il database vuoto.

## Avvio con Docker Compose

```bash
cp .env.example .env            # SECRET, DB_PASSWORD, BASE_URL
docker compose up -d --build    # http://localhost:3000
docker compose exec db psql -U santa santa -c "select name, initial_password from members"   # la prima password di Simo
```

- I dati stanno nel volume `gruppo-pg`. `docker compose down -v` **li cancella**.
- L'app applica da sola le migrazioni nuove. Per cambiare lo schema si aggiunge `migrations/003_….sql`; i file già applicati non si modificano.
- Cambiare `SECRET` costringe tutti a rientrare; i dati restano.

## Online, su un sottodominio

1. DNS: record `A` per `natale` verso l'IP del server di simonediaco.com.
2. `.env` sul server: `BASE_URL=https://natale.simonediaco.com`, `TRUST_PROXY=1`, `PORT=127.0.0.1:3010` (la 3000 è del sito principale), `SECRET` e `DB_PASSWORD` nuovi. Se 5433 è occupata, cambia `DB_PORT`.
3. Reverse proxy: HTTPS per il sottodominio, verso `127.0.0.1:3010`. Deve passare `Host` e `X-Forwarded-For`.
4. `docker compose up -d --build`, poi la prima password di Simo come sopra.

## Sviluppo

```bash
npm install
docker compose up -d db    # solo il database
npm run dev                # usa DATABASE_URL da .env
npm test                   # i test sul database usano uno schema temporaneo
node scripts/flow.mjs http://localhost:3000 /tmp/shots Simo <password>   # percorso completo in Chrome: MODIFICA I DATI
```

Codice: `server.js` (HTTP) → `lib/santa.js` (regole e registro attività) → `lib/repo.js` (SQL) → PostgreSQL. Testi in `content/it.json`.
