# 01 · Revisione del brief di ChatGPT

Fonte: [secret-santa-project.md](secret-santa-project.md) (v0.1, 3 dic 2026).

Il brief è solido: pensa a stati, sicurezza, casi limite (due soli partecipanti, idempotenza, rinunce tardive), privacy e consenso sulle foto, e distingue bene requisiti confermati da proposte. La maggior parte resta. Le modifiche servono a una cosa sola: **essere online entro domenica 6 dicembre**, perché le iscrizioni devono chiudersi il 12 e oggi è il 3.

## Cosa teniamo così com'è

- Mobile-first, nessuna installazione, browser di WhatsApp/Safari/Chrome come target principale.
- Adesione esplicita, scadenza, estrazione solo tra i confermati, nessuna adesione dopo la chiusura.
- Indizi regalo facoltativi, visibili solo al proprio Babbo Natale dopo l'estrazione, con opzione «Sorprendimi».
- Stati dell'edizione: `bozza → iscrizioni → chiusa → estratta → conclusa`.
- Estrazione server-side, casuale, con vincoli, controllo di fattibilità, transazione atomica e idempotente.
- L'organizzatore partecipa e non vede gli abbinamenti; non promettiamo segretezza crittografica.
- WhatsApp **assistito manualmente**: testi precompilati, copia e link `wa.me`. Nessuna automazione.
- Mai il destinatario nei messaggi; anteprima WhatsApp generica.
- Tono: ironico ma affettuoso, niente battute su corpo/salute, testi curati con ChatGPT.
- Accessibilità: testo ≥16–18px, tap ampi, nessuna gesture obbligatoria, `prefers-reduced-motion`, un'azione principale per schermata.
- La prova iniziale con **3 persone molto diverse** prima di produrre tutti i personaggi: ottima idea, la teniamo.
- «Non costruire un social network o un mondo 3D navigabile».

## Cosa cambiamo

### 1. Personaggi: statuine 3D stilizzate generate in codice (non MakeHuman/Avaturn)

È il punto più importante. La pipeline proposta (MakeHuman/MPFB in Blender, Avaturn da foto, HumanForge/VRM) significa:
- lavoro manuale in Blender per ogni persona, o foto dei familiari inviate a un servizio terzo;
- modelli GLB pesanti per i telefoni vecchi;
- volti semi-realistici, che rischiano l'effetto "manichino inquietante", proprio sulle facce di mamma e nonno;
- settimane di lavoro. Non le abbiamo.

**Proposta:** statuine 3D stilizzate (stile "decorazione natalizia in ceramica / designer toy") costruite in three.js a partire da un **JSON di tratti**: forma del viso, carnagione, capelli (forma e colore), barba, occhiali, sopracciglia, maglione, accessorio tipico. La somiglianza arriva dai **dettagli che riconosci al volo** (gli occhiali di papà, il caschetto della zia, il gilet dello zio), non dai lineamenti fotografici.

Vantaggi: sono 3D veri e ruotabili; l'editor è reale (ogni opzione cambia un parametro vero); sono leggere; nessuna foto entra nell'app; un nuovo familiare l'anno prossimo è un JSON in più. Dettagli in [03-statuine.md](03-statuine.md).

### 2. Accesso: solo link personale (niente griglia + verifica)

Il brief prevede: link comune → scelgo il personaggio → verifico l'identità con link o codice. Per chi ha 70 anni sono tre passaggi di troppo.

**Proposta:** ognuno riceve **il proprio link** su WhatsApp (dall'organizzatore, con il bottone `wa.me` del pannello). Lo apre ed è dentro: «Ciao Anna!». Il link viene scambiato subito con una sessione (cookie) e sparisce dalla barra degli indirizzi. Il link comune resta solo come pagina di presentazione, senza dati della famiglia. Chi perde il link preme «Non trovo il mio link» e scrive all'organizzatore.

### 3. Voto della quota: solo 4 opzioni fisse

Teniamo il voto (è divertente e coinvolge), ma togliamo «altra cifra»: aggiunge validazione e confusione senza un vero beneficio.
- Opzioni: **20 · 30 · 40 · 50 €**, minimo comune, nessun massimo.
- Regola proposta (da approvare, va scritta *prima* del voto): **vince la cifra più votata; in caso di parità, la più bassa**. Nessun voto = 20 €.
- Risultato nascosto fino alla chiusura.

### 4. Modello dati: da 12 entità a 5 tabelle

`Family, FamilyMember, AvatarPreset, Edition, Participation, BudgetVote, GiftHints, Assignment, Exclusion, GiftProgress, AccessCredential, Notification` diventano 5 tabelle (`members`, `editions`, `participations`, `exclusions`, `assignments`): voto, indizi e stato del regalo stanno dentro `participations`. Lo storico per gli anni successivi funziona comunque. Vedi [04-architettura.md](04-architettura.md).

### 5. Schermate: da 12 a un percorso guidato di 4 passi

Landing + selezione + verifica + personaggio + adesione + quota + indizi + conferma diventano: **Ciao → Ci sei? → Quota → Indizi → Fatto**. Tutto il resto è la "casa" (il globo di neve) che cambia con le fasi. Vedi [02-concept-ux.md](02-concept-ux.md).

### 6. Consegna a fasi, allineata al calendario

Non serve avere tutto pronto per il lancio. L'estrazione serve il 13, il regalo da scartare serve il 13, la "missione regalo" serve dopo. Pubblichiamo per fasi (vedi [05-piano-task.md](05-piano-task.md)); ogni novità diventa anche un motivo per riaprire il sito («Ora puoi personalizzare la tua statuina!»).

## Cosa togliamo (o rimandiamo)

| Voce del brief | Decisione | Perché |
|---|---|---|
| MakeHuman/MPFB, Avaturn, HumanForge, VRM | Tolto | Sostituito dalle statuine procedurali |
| «Altra cifra» nel voto | Tolto | Complessità senza beneficio |
| Ricerca nella griglia personaggi | Tolto | Famiglia piccola, accesso con link personale |
| WhatsApp Business API, SMS, Web Push | Tolto | Già sconsigliati nel brief; fuori dall'MVP |
| Coda notifiche con stati e timestamp | Semplificato | Solo «segna come inviato» nel pannello |
| Gestione membri/foto da pannello admin | Rimandato | I familiari si caricano da un file JSON (più veloce, più sicuro) |
| Archivio e nuova edizione (interfaccia) | Rimandato a P2 | Il modello dati li supporta già |
| Editor personaggio in P0 | Spostato alla fase 1.5 | Arriva a metà settimana come novità |
| Domande anonime, mascotte, guardaroba, premi | P2 | Come nel brief |

## Aggiunte

- **Concept unico: la palla di neve di famiglia.** Ogni iscritto entra nel globo come statuina; alla chiusura il vetro si appanna; all'estrazione il globo si scuote e la neve, posandosi, rivela il tuo destinatario. Vedi [02-concept-ux.md](02-concept-ux.md).
- **Rinuncia dopo l'estrazione**, gestita senza rifare tutto: chi doveva fare il regalo a X riceve il destinatario di X. L'organizzatore preme un bottone senza vedere i nomi; solo la persona interessata riceve un avviso.
- **Animazioni come preset di codice** (saluta, saltella, braccia conserte, ride…). ChatGPT sceglie il preset adatto a ogni persona; non serve animazione 3D vera.
- **Testi in un file unico** (`content/it.json`) con un limite di caratteri per campo, da compilare con ChatGPT e verificare in automatico.
