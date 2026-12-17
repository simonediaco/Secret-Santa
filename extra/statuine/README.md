# 03 · Le statuine (personaggi)

## Idea

Statuine 3D stilizzate **in stile film d'animazione**: testa grande, occhioni lucidi con riflesso, palpebre che sbattono, guance rosate, luce calda frontale e controluce fredda. Corpo semplice, superfici morbide, colori pieni.

**Look unico per tutti: il 25 mattina si va in pigiama o maglione buffo**, quindi le statuine indossano pigiami (righe, quadri, pois…) o maglioni natalizi (renne, rombi, fiocchi, alberi) e sempre le pantofole col pon-pon. Sono costruite in **three.js** con forme generate in codice (niente modelli scaricati), quindi:
- tutte nello stesso stile;
- leggere (nessun file 3D da scaricare, solo un JSON di pochi byte per persona);
- ruotabili e animabili;
- modificabili davvero: l'editor cambia gli stessi parametri del JSON.

La somiglianza nasce dai **tratti distintivi**. La regola per ogni persona: *qual è la cosa da cui la riconosceresti da 20 metri?* Quella deve esserci.

## Parti della statuina

| Parte | Varianti iniziali (estendibili dopo la prova) |
|---|---|
| Testa / viso | forma: ovale, tondo, squadrato, allungato, a cuore · guance: normali, piene · carnagione: palette di 8 toni |
| Occhi | forma: tondi, a mandorla, piccoli, sorridenti · colore |
| Sopracciglia | sottili, medie, folte, arcuate · colore |
| Naso | piccolo, medio, pronunciato |
| Bocca | sorriso, sorriso aperto, neutra |
| Capelli | calvo, stempiato, rasati, corti lisci, corti ricci, ciuffo, medi, caschetto, lunghi lisci, lunghi mossi, raccolti, coda · colore + quantità di grigio (0–1) |
| Barba / baffi | nessuna, baffi, pizzetto, corta, folta · colore + grigio |
| Occhiali | nessuno, tondi, rettangolari, grandi, mezzaluna da lettura, da sole in testa · colore montatura |
| Corporatura | esile, media, robusta · altezza: bassa, media, alta (proporzioni, non realismo) |
| Look | pigiama, maglione_buffo · colore principale + secondario · fantasia: tinta_unita, righe, quadri, pois, fiocchi, renne, alberi, rombi (pantofole sempre) |
| Accessorio tipico | nessuno, cerchietto_renna, berretto, sciarpa, tazza, libro, collana (altri si aggiungono su richiesta) |
| Animazione | preset (vedi sotto) |

Il cappello di Babbo Natale è un accessorio di **stato**: lo indossa chi si è iscritto. Non fa parte del profilo.

## Animazioni: preset in codice

ChatGPT non produce animazioni 3D, ma può scegliere il **carattere** di ogni statuina tra preset che costruisco io (piccoli movimenti delle parti con GSAP):

| Preset | Movimento a riposo | Quando lo usa la scena |
|---|---|---|
| `calmo` | respira, oscilla piano | default |
| `saltellante` | piccoli saltelli | persone vivaci |
| `braccia_conserte` | braccia incrociate, picchietta il piede | "lo scettico" della famiglia |
| `saluta` | saluta con la mano | persone espansive |
| `ride` | sussulta ridendo | il burlone |
| `balla` | dondola a ritmo | — |

Eventi comuni a tutti: **entra nel globo** (salto + scia di neve) all'iscrizione, **saluta** quando la tocchi, **sorpresa** quando viene estratta.

## Flusso di produzione

1. **Prova (fase 0):** costruisco il motore e 3 statuine da 3 profili reali molto diversi (es. una persona anziana, una con barba/occhiali, una con capelli lunghi). Tu giudichi: «li riconosco?». Si aggiustano varianti e proporzioni.
2. **Schede:** con ChatGPT compili una scheda per ogni familiare nel formato JSON qui sotto (vedi anche [06-per-chatgpt.md](06-per-chatgpt.md)).
3. **Import:** le schede vanno in `data/family.json`. Lo script di controllo segnala valori non ammessi.
4. **Ritocco:** guardiamo la galleria di tutte le statuine insieme e correggiamo.
5. **Fallback:** uno script genera una PNG per statuina (Playwright), usata su telefoni senza WebGL e nelle miniature.

## Formato JSON di una statuina (contratto con ChatGPT)

I valori devono essere **esattamente** quelli delle liste ammesse: la fonte di verità è [`data/avatar-schema.json`](../data/avatar-schema.json). Esempi completi in [`data/esempi.json`](../data/esempi.json).

```json
{
  "id": "zia-anna",
  "nome": "Anna",
  "soprannome": "Zia Anna",
  "statuina": {
    "viso": { "forma": "tondo", "guance": "piene", "carnagione": 3 },
    "occhi": { "forma": "sorridenti", "colore": "marrone", "ciglia": true },
    "sopracciglia": { "tipo": "arcuate", "colore": "castano_scuro" },
    "naso": "piccolo",
    "bocca": "sorriso",
    "capelli": { "stile": "caschetto", "colore": "castano", "grigio": 0.3 },
    "barba": { "tipo": "nessuna", "colore": "castano", "grigio": 0 },
    "occhiali": { "tipo": "rettangolari", "colore": "rosso" },
    "corpo": { "corporatura": "media", "altezza": "bassa" },
    "abito": { "tipo": "maglione_buffo", "colore": "verde_bosco", "secondario": "crema", "fantasia": "rombi" },
    "accessorio": "tazza",
    "animazione": "saluta"
  },
  "tratto_distintivo": "occhiali rossi rettangolari e caschetto",
  "note_incerte": "colore occhi non visibile in foto"
}
```

`tratto_distintivo` e `note_incerte` servono a me per controllare la resa; nell'app non compaiono.

## Privacy

- Le foto servono solo a ChatGPT per descrivere i tratti; **non entrano nell'app né nel repository**.
- Chiedere il consenso prima di usare le foto. Chi preferisce riceve una statuina generica, che può personalizzare da sé.
- Niente tratti che possano ferire: peso, calvizie, rughe o altri dettagli fisici si rappresentano solo se la persona ci scherza sopra volentieri.

---

> **Rimandato (4 dicembre 2026).** Il codice delle statuine è stato tolto dall'app e conservato qui, non servito e non incluso in Docker.
> Per riprenderlo: rimettere `figurine/` in `public/js/`, `lab.js` + i CSS e una route `/lab` (vedi la cronologia nei documenti).
