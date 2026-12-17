# 06 · Testi da rifinire con ChatGPT

Questo file si può incollare così com'è in ChatGPT, **insieme al contenuto attuale di `content/it.json`**. Le statuine sono rimandate: per ora servono solo i testi.

## Cosa chiedere

Riscrivi i valori di `content/it.json` mantenendo **identiche le chiavi** e la struttura (gli array restano array). Restituisci un unico JSON valido, pronto da incollare al posto del file.

## Come funziona il sito (contesto per i testi)

1. Simone manda **un solo link** nei gruppi WhatsApp di famiglia.
2. Chi lo apre vede la palla di neve con i nomi di chi è già dentro e due bottoni: «Mi iscrivo» e «Sono già iscritto».
3. Per iscriversi servono nome, cellulare e una password semplice. Poi si vota la quota minima e si lasciano indizi.
4. Si rientra con cellulare e password. Chi la dimentica scrive a Simone su WhatsApp e riceve un codice di 6 cifre.
5. Alla chiusura il globo si sigilla. All'estrazione si scuote il globo e si scopre a chi si fa il regalo.
6. Lo scambio è il 25 mattina, **solo in pigiama o maglione brutto**.

## Tono

- Ironico ma affettuoso, mai infantile, frasi brevi, comprensibili a 70 anni.
- Niente inglese: non usare "login", "account", "wishlist", "username".
- Si dice «entra», «iscriviti», «numero di cellulare», «password».
- Gli `*asterischi*` indicano la parola in corsivo rosa d'accento: al massimo una per titolo.
- Lo stile grafico è "trash moderno" (velluto rosso, cromature, adesivi): i testi possono osare un po'.

## Limiti di lunghezza (spazi inclusi)

Oltre il limite il testo non entra sul telefono.

| Chiavi | Dove compaiono | Limite |
|---|---|---|
| `meta.title` / `meta.description` | anteprima del link su WhatsApp | 60 / 120 |
| `marquee` (array) | nastro che scorre in alto | 35 ciascuna |
| `badge` | adesivo rotondo che gira | 50 |
| `landing.title` / `landing.closed_title` | titolo grande della pagina d'ingresso | 45 |
| `landing.text` / `landing.closed_text` | sotto il titolo | 160 |
| `landing.join` / `landing.login` | bottoni | 20 / 30 |
| `landing.count` / `landing.count_none` | adesivo con quanti sono nel globo | 35 / 80 |
| `register.title` / `register.text` | pagina d'iscrizione | 30 / 120 |
| `register.*_label` / `register.*_ph` / `register.*_help` | etichetta / esempio nel campo / aiuto sotto il campo | 35 / 30 / 90 |
| `register.cta` | bottone d'iscrizione | 24 |
| `register.err_*` | errori sotto i campi | 110 |
| `login.title` / `login.text` | pagina d'accesso | 30 / 100 |
| `login.error` / `login.too_many` | errori | 80 / 110 |
| `login.forgot_text` | messaggio WhatsApp a Simone | 160 |
| `password.*` | pagina «nuova password» | titolo 35, testi 120, bottone 24 |
| `account.*` | riga in fondo: «Non sei X? Esci · Cambia password» | 25 |
| `welcome.title` / `welcome.intro` | chi torna l'anno dopo | 30 / 120 |
| `welcome.rules` (4 coppie titolo + testo) | «Come funziona» | 30 + 110 |
| `budget.*` | voto della quota minima | titolo 35, testo 140, etichette 26 |
| `hints.*` | indizi per Babbo Natale | titolo 40, testo 120, campi 40 |
| `done.*` | conferma d'iscrizione | 30 / 140 |
| `home.*` | casa: titoli 40, testi 120, etichette 30 |
| `reveal.*` | scuotere il globo e scoprire il nome | titolo 30, testi 100, bottoni 24 |
| `wa.group_*` | messaggi per i gruppi | 280 |
| `wa.not_seen` / `wa.nudge` / `wa.code` | messaggi a una persona | 220 |

Segnaposto da lasciare intatti: `{nome}`, `{scadenza}`, `{estrazione}`, `{scambio}`, `{link}`, `{n}`, `{totale}`, `{admin}`, `{telefono}`, `{codice}`.

## Regole fisse

- Nei messaggi WhatsApp **non va mai** il nome del destinatario estratto.
- `wa.group_launch` deve contenere `{link}` e `{scadenza}`. `wa.code` deve contenere `{codice}`, `{telefono}` e `{link}`.
- Gli errori dicono cosa fare, senza colpevolizzare («Scrivilo tutto, es. 333 123 4567»).
