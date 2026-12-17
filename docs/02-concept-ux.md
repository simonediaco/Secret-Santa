# 02 · Concept ed esperienza

## Il concept: la palla di neve di famiglia

Seguiamo il metodo della skill frontend: **un solo elemento firma** che cambia stato a ogni fase e reagisce all'utente.

L'elemento è una **palla di neve** con dentro un piccolo villaggio natalizio. Dentro ci sono le statuine della famiglia.

| Fase | Stato del globo | Cosa fa l'utente |
|---|---|---|
| Iscrizioni aperte | Villaggio con le casette. Ogni iscritto **entra nel globo** come statuina; più iscritti = più luci accese | Si iscrive e vede la sua statuina "entrare" con un salto |
| Ultime 48 ore | La neve cade più fitta, le luci lampeggiano | — |
| Chiusa, in attesa | Il vetro si **appanna** (brina), coperchio sigillato con un nastro rosso | Countdown all'estrazione |
| Estrazione | **Tieni premuto** (o premi «Scuoti») e il globo si scuote: tempesta di neve. Quando si posa, al centro resta **una sola statuina**: il tuo destinatario | Scopre chi gli è toccato, poi legge gli indizi |
| Verso lo scambio | Il globo si scalda: luci calde, la tua statuina vicino a un pacco che cresce con la checklist | Segna «comprato» e «impacchettato» |
| Conclusa | Globo con tutti attorno all'albero | — |

Interazione: il globo è l'elemento che risponde. Si **ruota trascinando** e reagisce al tocco con un piccolo scossone di neve. Non ci sono effetti che "appaiono" sopra la pagina. Il bottone «Scuoti» c'è sempre, così il gesto non è mai obbligatorio.

Alternative valutate: la "mensola delle statuine" e il "calendario dell'avvento". Il globo vince perché contiene le statuine in modo naturale e perché **scuotere per estrarre** è un gesto che chiunque capisce.

## Percorso del partecipante (link personale)

Ogni schermata ha un'azione principale grande in basso, raggiungibile col pollice, e una secondaria testuale.

```
[Link WhatsApp] → 1 Ciao → 2 Ci sei? → 3 Quota → 4 Indizi → 5 Fatto → Casa (globo)
```

1. **Ciao.** «Ciao Anna!» con la sua statuina che saluta e ruota piano.
   Principale: **«Sono io!»** · secondaria: «Non sono Anna» (aiuto). In tre righe: cos'è, regola (un regalo, una persona), scadenza con data e countdown.
2. **Ci sei?** «Quest'anno ci sei?» → **«Sì, ci sono!»** / «Quest'anno passo». Conferma: la statuina salta nel globo.
3. **Quota.** «Quanto vuoi che sia il *minimo* per il regalo?» Quattro bottoni grandi: 20/30/40/50 €. Sotto, la regola in una riga: «Vince la cifra più votata. In caso di parità, la più bassa. Nessun tetto massimo.»
4. **Indizi.** «Caro Babbo Natale, ti lascio qualche indizio.» Chip toccabili (Libri, Cucina, Sport, Casa, Tecnologia, Viaggi, Musica, Giardino, Benessere…), un campo breve «Mi piacerebbe…», un campo «Per favore no…». Grande scorciatoia: **«Sorprendimi»**. Tutto facoltativo, pulsante «Salta».
5. **Fatto.** Riepilogo in tre righe + «Puoi cambiare tutto fino al 12 dicembre alle 23:59». Si arriva alla casa.

**Casa (globo):** globo a schermo, sotto il countdown della fase e al massimo 2 azioni («Modifica la mia iscrizione», «Personalizza la statuina» dalla fase 1.5). Il roster pubblico mostra **solo chi c'è**: chi non ha risposto o ha rinunciato non viene distinto e non viene mostrato come "rifiuto".

**Dopo l'estrazione:** la casa diventa «Il tuo regalo è per…» con il globo da scuotere. Poi: statuina del destinatario, indizi, quota finale, data dello scambio, bottone «Nascondi» (per chi guarda il telefono vicino agli altri) e checklist «Comprato / Impacchettato».

## Pannello organizzatore

Stessa app, a `/admin`, visibile solo al profilo admin.
- Fasi e date (scadenza, estrazione, scambio) in ora italiana.
- Tabella familiari: stato adesione, ha votato sì/no, indizi sì/no, ha visto l'estrazione, regalo pronto. **Mai gli abbinamenti.**
- Per ognuno: «Invia link» (`wa.me` con testo pronto), «Rigenera link», «Segna come inviato».
- Messaggi pronti per il gruppo: invito, promemoria «mancano 2 giorni», «estrazione fatta», «tra 3 giorni ci scambiamo i regali». Bottoni «Copia» e «Condividi».
- Esclusioni (coppie) con controllo di fattibilità prima dell'estrazione.
- «Estrai ora» (attivo solo dopo la chiusura; poi l'estrazione parte anche da sola all'ora fissata).
- Rinuncia tardiva di X: un bottone che sistema gli abbinamenti senza mostrarli.

## Regole di design (30–70 anni)

- Testo base 18px, titoli grandi, contrasto AA o superiore, bottoni ≥ 56px d'altezza a tutta larghezza.
- Un'azione principale per schermata; il pulsante "indietro" è sempre visibile.
- Parole semplici: «Lista indizi», «Ci sono!», «Fatto». Mai "submit", "wishlist", "login".
- Date sempre assolute oltre al countdown: «sabato 12 dicembre, ore 23:59».
- Ogni pagina funziona **anche senza JavaScript o WebGL**: sono form normali generati dal server. Il 3D e le animazioni sono un livello in più.
- `prefers-reduced-motion`: niente tempesta di neve, il destinatario appare con una dissolvenza.
- Suoni: spenti di default (eventuale P2).
- Test reale con almeno 2 familiari, di cui uno over 65, prima del lancio.

## Identità visiva (proposta da rifinire)

- Palette: rosso bacca profondo, verde abete scuro, crema/carta, oro caldo per le luci; neve bianca calda, non grigia.
- Tipografia (dalla skill): un display variabile espressivo per i titoli, un serif corsivo per gli accenti (`*asterischi*` nei testi), un mono piccolo per date e countdown. Font self-hosted.
- Texture: carta e lana (maglioni) per sfondi e bottoni, niente glassmorphism generico.

---

## Aggiornamento 4 dicembre: direzione "trash moderno"

- **Niente statuine per ora**: nel globo ci sono **palline natalizie cromate/iridescenti con i nomi**, che rimbalzano con una piccola fisica (tocco = scossone, tieni premuto = tempesta, su Android anche scuotendo il telefono).
- Dentro: albero di lamé dorato con lucine, brillantini multicolore che scintillano, base laccata rossa con anelli dorati e targhetta "FAMIGLIA ✦ 2026".
- Stati: **aperto** (palline degli iscritti, la tua è dorata) · **nuovo iscritto** (la tua pallina cade dentro) · **sigillato** (vetro appannato, nastro rosso con fiocco) · **rivelazione** (tempesta, poi la pallina del destinatario sale al centro e si ingrandisce, nome cromato + coriandoli).
- Interfaccia: velluto rosso con grana, titoli cromati oro (Bricolage Grotesque condensato) con accenti in corsivo rosa (Instrument Serif), adesivi lime/rosa, card neo-brutaliste con bordi neri e ombre piene, nastro che scorre in alto, adesivo circolare rotante.
- Librerie: three.js (globo), GSAP con SplitText (titoli lettera per lettera), Physics2D (coriandoli). Tutto servito in locale, niente CDN.

## Aggiornamento 4 dicembre: un solo link, iscrizione con cellulare e password

Al posto dei link personali:

```
[Link unico nei gruppi] → Landing (globo + «Mi iscrivo») → 1 Iscrizione → 2 Quota → 3 Indizi → Fatto → Casa (globo)
                                                    └ «Sono già iscritto» → Entra (cellulare + password) → Casa
```

- **Landing:** titolo, adesivo «Nel globo siamo già in N», globo con i nomi, «Mi iscrivo» (principale) e «Sono già iscritto, entro», poi countdown e «Come funziona». A iscrizioni chiuse resta solo «Entra».
- **Iscrizione:** nome, cellulare e password, con un bottone «Mostra» per vedere cosa si scrive. Gli errori compaiono sotto il campo e spiegano cosa fare.
- **Entra:** cellulare + password. «Ho dimenticato la password» apre WhatsApp verso Simone, che manda un codice. Al primo accesso con il codice si sceglie una password nuova.
- In fondo alle pagine personali: «Non sei X? Esci · Cambia password» (telefoni condivisi in famiglia).
- **Pannello admin:** vede tutto (telefoni, voti, indizi, accessi). Gli abbinamenti restano in una «busta» da aprire solo se serve.
