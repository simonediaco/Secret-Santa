# Secret Santa familiare — Product brief
Versione 0.1 · 3 dicembre 2026 · Documento per Claude Code

## 1. Visione
Creare una web app mobile-first per rendere finalmente semplice e divertente il Secret Santa della famiglia. L'esperienza deve ricordare un piccolo videogioco natalizio, non un gestionale. Pubblico: adulti tra 30 e 70 anni, con competenze digitali diverse. Partecipazione volontaria. Non citare Rossano né imporre vincoli geografici nell'interfaccia. Riutilizzabile ogni Natale.

## 2. Requisiti di prodotto
- Un link comune condiviso nel gruppo WhatsApp; nessuna installazione obbligatoria.
- Familiari precaricati con nome, personaggio riconoscibile e, dove disponibili, dettagli ironici autentici.
- Personaggi tridimensionali stilizzati, non emoji o semplici avatar piatti. Priorità alla somiglianza del volto, corpo secondario. Editor facoltativo per volto, capelli, barba, occhiali, colori, vestiti e accessori, nei limiti del motore scelto. Ripristino del personaggio iniziale.
- Ogni partecipante fa un solo regalo a una sola persona e ne riceve uno. Il destinatario è segreto.
- Adesione esplicita, scadenza, voto per la quota minima e preferenze regalo facoltative. Nessun tetto massimo di spesa.
- Estrazione dopo la chiusura, esclusivamente tra i confermati; niente nuove adesioni dopo la chiusura ordinaria.
- Comunicazioni semplici via WhatsApp; accesso privato al risultato; gestione admin e archivio annuale.

## 3. Esperienza utente e schermate
1. Landing: titolo provvisorio, spiegazione in poche righe, scadenza con data assoluta e countdown, CTA «Partecipa», accesso per chi è già iscritto.
2. Selezione personaggio: griglia con anteprime, nomi, ricerca se numerosi, stati di adesione visibili solo nella cerchia autorizzata. Evitare di rendere pubblici rifiuti individuali senza necessità.
3. Verifica identità: link privato oppure codice; la sola scelta del nome non autorizza modifiche o accessi.
4. Personaggio: anteprima 3D ruotabile, «Va bene così» come azione primaria e «Personalizza» secondaria. Nessun obbligo di editing.
5. Adesione: «Quest'anno ci sei?»; possibilità di confermare o rinunciare, modificabile fino alla deadline.
6. Quota: voto rapido, default 20 euro, opzioni 20/30/40/50 e altra cifra ammessa sopra o uguale a 20. Esplicitare che si vota la spesa MINIMA comune, non quanto si spenderà personalmente.
7. Indizi: interessi, testo libero breve, eventuali cose da evitare, oppure «Sorprendimi». Tutto facoltativo. Visibili al proprio Secret Santa dopo l'estrazione, non pubblicamente.
8. Conferma: riepilogo, data di estrazione, possibilità di rientrare e modificare fino alla scadenza.
9. Attesa: countdown, informazioni dell'edizione e villaggio/roster. Dopo la scadenza gli iscritti vedono lo stato di attesa dell'estrazione.
10. Estrazione: pacco virtuale apribile con animazione non obbligatoria; mostra solo il destinatario autorizzato, il suo personaggio, gli indizi, quota e data di consegna. Nascondi/mostra; accesso recuperabile.
11. Missione regalo: facoltativo, checklist acquistato/impacchettato; eventuale progresso aggregato senza rivelare abbinamenti.
12. Fine evento: chiusura, eventuale svelamento solo se concordato; archivio per admin e nuova edizione con profili riutilizzabili.

## 4. Budget e regole da ratificare
Richiesta: minimo iniziale 20 euro, nessun massimo; i partecipanti votano il minimo definitivo. Proposta coerente con la richiesta: moda (cifra più votata), parità risolta a favore della cifra inferiore, un voto per partecipante confermato, modificabile prima della chiusura, risultati nascosti fino alla fine. Default 20 se nessun voto valido; non confondere assenza di voto con voto espresso. Le cifre personalizzate devono essere validate e normalizzate in euro interi. Attenzione: la moda può vincere con meno del 50% dei voti. Alternativa più inclusiva: mediana inferiore o soglia di maggioranza, con regola dichiarata prima dell'adesione. Decisione finale ancora aperta. Evitare che la quota aumenti a sorpresa oltre la disponibilità di qualcuno: proporre una conferma informata della regola o gestire una breve riconferma prima dell'estrazione se necessario, mai dopo.

## 5. Calendario
Proposta: chiusura 12 dicembre 2026 ore 23:59, estrazione 13 dicembre (Santa Lucia); alternativa estrazione 15 dicembre. Scambio 24 o 25 dicembre da confermare. Date e orari configurabili, timezone Europe/Rome. Promemoria 48 ore prima della scadenza, all'estrazione, alcuni giorni prima dello scambio. Nessuna data definitiva è stata approvata. Se la chiusura è automatica, eventuale proroga esplicita solo prima dell'estrazione con avviso a tutti.

## 6. Estrazione e stati
Stati edizione: bozza → iscrizioni aperte → chiuse → estratta → conclusa. Stati partecipazione: in attesa, confermata, rinuncia. Separare lo stato di lettura dell'assegnazione da quello del regalo.
- Estrazione server-side con generatore casuale adeguato, vincoli e controllo di fattibilità, transazione atomica e idempotenza.
- Minimo due confermati; per due persone lo scambio reciproco è inevitabile. Nessuno estrae se stesso e ciascuno compare una sola volta come destinatario.
- Esclusioni tra coppie, reciprocità e ripetizioni dell'anno precedente sono opzioni, non regole confermate. Segnalare vincoli impossibili senza pubblicare abbinamenti.
- Nessuna riestrazione ordinaria dopo la pubblicazione. Gestire rinunce tardive come eccezioni amministrative, senza promettere anonimato se occorre intervenire.
- L'admin non vede ordinariamente le assegnazioni; un gestore del database potrebbe comunque accedervi. Non promettere segretezza crittografica assoluta.

## 7. Direzione artistica e microcopy
Stile: character creator da videogioco, semi-realistico stilizzato, espressivo, atmosfera natalizia moderna e calda. Non copiare asset di GTA, Sims o altri giochi. Interfaccia italiana, ironica ma affettuosa, non infantile. Evitare umiliazioni, stereotipi e battute inventate sulla vita reale.
Esempi provvisori:
- «Quest'anno il Secret Santa si fa davvero.»
- «Un solo regalo. Una sola persona. Ce la possiamo fare.»
- «L'affetto non ha prezzo. I regali, purtroppo, sì.»
- «Il bagnoschiuma è ammesso. La fantasia è incoraggiata.»
- «Il destino ha deciso. Non si accettano ricorsi.»
- «Miracolo di Natale: qualcuno si è organizzato in anticipo.»
- «Caro Babbo Natale, ti lascio qualche indizio. Il resto è nelle tue mani.»
Nomi, testi definitivi, soprannomi e battute personali verranno curati con ChatGPT e l'organizzatore, non inventati autonomamente da Claude. Villaggio dinamico, decorazioni che aumentano con le adesioni, animazioni idle e mascotte sono idee opzionali; non devono ostacolare il flusso.

## 8. Pipeline avatar — proposta da validare prima dell'implementazione completa
Separare descrizione della persona, configurazione del motore 3D e asset effettivi. Una foto o un prompt non genera da solo una mesh affidabile, riggata e modificabile. Claude deve integrare un motore o una pipeline realmente disponibile, non simulare l'editor con slider senza effetto.
A. Prima scelta per un prototipo controllabile: MakeHuman/MPFB (Blender) o una base equivalente con morph target facciali, mesh modulare, esportazione GLB con shape keys selezionate, rendering Three.js/React Three Fiber se coerente con la skill frontend. Alternativa browser-first da valutare: HumanForge o vrm-avatar-maker (verificare maturità, licenze, sicurezza e qualità). Non assumere compatibilità o mapping dei parametri.
B. Alternativa rapida: Avaturn, generazione da foto e SDK/API; verificare costi, termini, trattamento immagini, stile e possibilità di modificare effettivamente i lineamenti del viso. L'API di creazione documentata richiede più angolazioni. Non vincolare tutto il progetto a un provider prima del test.
C. Fallback: render statico 3D ad alta qualità per i telefoni non compatibili; non spacciare immagini statiche per editor 3D. Usare miniature nella griglia e caricare un solo modello 3D alla volta, asset compressi, cache, lazy loading, fallback WebGL.
Prova iniziale: tre persone con visi molto diversi, incluse una persona anziana e una con occhiali/barba se disponibili. Verificare riconoscibilità, tempo di creazione, editing reale, prestazioni mobile, licenze e costo. Solo dopo decidere il motore e produrre tutti gli avatar. Prevedere preset e versione del motore, configurazione originale e personalizzata; consentire reset. Salvare la configurazione come JSON solo dopo aver verificato i parametri supportati.

### Scheda di raccolta per ogni familiare (da compilare con ChatGPT)
ID stabile; nome visualizzato; soprannome reale facoltativo; foto frontale recente e, se possibile, tre quarti/profilo; forma del volto, mandibola/mento, guance, fronte, sopracciglia, occhi, naso, bocca, capelli/attaccatura, barba, occhiali, segni visibili distintivi; accessori e abiti tipici. Separare osservazioni certe da dettagli non visibili o incerti. Niente deduzioni caratteriali dalle fotografie.
Informazioni raccontate dall'organizzatore: 2-3 abitudini, interessi, frasi tipiche, episodi divertenti, tono e temi da evitare. ChatGPT restituisce descrizione tecnica, profilo creativo, 2-3 microcopy alternative e JSON semantico neutro; Claude traduce il JSON nel motore scelto. Non usare dati sensibili o battute su salute, corpo o altre vulnerabilità. Ottenere il consenso all'uso delle foto e dei personaggi, in particolare prima di inviarli a servizi terzi; offrire avatar generico e possibilità di rimozione. Non raccogliere foto più del necessario.

## 9. WhatsApp e notifiche
MVP consigliato: pannello admin con messaggi precompilati, copia testo per gruppo famiglia e link wa.me/NUMERO?text=TESTO_CODIFICATO per messaggi individuali dal proprio WhatsApp. L'utente deve premere Invio; il click non prova l'avvenuta consegna. Per il gruppo utilizzare condivisione/copia e selezione manuale, non promettere invio automatico al gruppo esistente.
Eventi: invito comune, promemoria ai non confermati, annuncio estrazione, link privato individuale, promemoria ai non letti e al regalo non pronto. Non includere mai il destinatario estratto nei messaggi. Pannello con coda, stato preparato/inviato manualmente dichiarato e timestamp, senza inventare ricevute.
Automazione opzionale: WhatsApp Business Platform ufficiale con numero/account idoneo, consenso, template dove richiesti, verifica costi e webhook. Non automatizzare il profilo WhatsApp personale tramite bot WhatsApp Web non ufficiali: fragilità, rischio account e privacy. Non assumere che eventuali API per gruppi business possano accedere al gruppo familiare esistente. SMS e Web Push facoltativi: iPhone richiede app web aggiunta alla Home e autorizzazione; notifiche in-app visibili solo quando si entra. Non bloccare l'MVP su queste integrazioni.

## 10. Identità e privacy
Link comune per scoprire il sito, eventualmente protetto con codice famiglia o invito non indicizzabile; protezione reale server-side per dati privati. Link personali casuali, revocabili, con scadenza o scambio per sessione sicura; alternativa OTP se si integra un provider. Non basta conoscere nome o numero. Verifica prima di confermare, votare, modificare avatar o vedere l'assegnazione. Sessione persistente, recupero tramite admin. Nessun telefono nelle risposte API pubbliche, nessuna assegnazione nel payload globale; autorizzazioni per record, HTTPS, rate limiting, segreti server-side, minimizzare logging di token e foto. Non inserire token in analytics/referrer. Preview WhatsApp generica. Consenso e rimozione dei profili; accesso ristretto alla famiglia.

## 11. Admin e dati
Admin: gestione familiari, foto/avatar, edizioni, date, quota, adesioni, vincoli, validazione e avvio estrazione, messaggi, recupero accesso e archivio. Possibilità di partecipare senza vedere le assegnazioni altrui.
Modello logico indicativo: Family, FamilyMember, AvatarPreset, Edition, Participation, BudgetVote, GiftHints, Assignment, Exclusion, GiftProgress, AccessCredential, Notification. Relazioni e persistenza da definire con Claude. Profilo permanente distinto dalle adesioni annuali. Vincoli univoci per membro/edizione, giver e recipient; backup e gestione fusi orari.

## 12. UX, accessibilità e criteri di accettazione
Mobile first, browser WhatsApp/Safari/Chrome, testo leggibile 16–18 px, tap target ampi, focus e contrasto adeguati, no gesture obbligatorie, preferenze reduced motion, una CTA principale, nessun obbligo di installare o editare. Navigazione da tastiera, testi accessibili anche con animazioni disattivate. Il flusso rapido deve essere verificato con familiari reali, compreso chi ha poca dimestichezza digitale.
Test: adesione e voto aggiornabili entro deadline, chiusura server-side, impossibilità di voti duplicati/impersonificazione, parità e voti mancanti, estrazione valida e idempotente, vincoli impossibili, accesso privato da nuovo dispositivo, nessuna fuga di assegnazioni, editor con modifiche persistenti e reset, fallback su telefono senza WebGL, anteprime senza dati privati, nuova edizione senza alterare lo storico.

## 13. Priorità e incarico per Claude
P0: flusso adesione, identità, voto, deadline, estrazione, area privata, admin, WhatsApp manuale assistito, personaggi precaricati ed editor 3D (prototipo tecnico immediato in parallelo; definire un fallback concordato). P1: microcopy personale, indizi, apertura regalo animata, villaggio, checklist, archivio. P2: domande anonime, mascotte, guardaroba sbloccabile, premi e notifiche automatiche. Non costruire un social network o un mondo 3D navigabile.
Usare la skill frontend già creata dall'organizzatore, quando fornita/disponibile; non presumere di conoscerne il contenuto. Claude è responsabile delle scelte implementative e della programmazione. Prima di procedere: validare il motore avatar con una prova concreta, proporre architettura e piano di rilascio, esplicitare dipendenze/costi e distinguere requisiti confermati da suggerimenti. Il nome, le date, il metodo di voto, il motore avatar, l'autenticazione definitiva e l'eventuale automazione WhatsApp restano da approvare. Nessuna fotografia o numero reale è incluso in questo documento.

## 14. Riferimenti tecnici consultati
- MakeHuman/MPFB: https://www.makehumancommunity.org/mpfb/docs/assets/concept_targets.html
- MPFB Blender: https://extensions.blender.org/add-ons/mpfb/
- Avaturn: https://docs.avaturn.me/ e https://docs.avaturn.me/docs/integration/api/create-avatar-with-api/
- HumanForge: https://github.com/abdulrehman043/humanforge
- VRM Avatar Maker: https://github.com/ffunch/vrm-avatar-maker
- WhatsApp click to chat: https://faq.whatsapp.com/5913398998672934/?locale=it_IT
- Meta Business Platform: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview
I riferimenti non costituiscono una validazione pratica delle librerie o dei costi.
