# Subbuteo Club Brescia · Oltre la cortina di ferro

## Produzione del club · 30 dicembre 2026

https://subbuteoclubbrescia.vercel.app/ e il precedente indirizzo Vercel servono il portale con i tre tornei. Pubblicazione diretta tramite CLI. Prima di nuovi push controllare la sincronizzazione con GitHub. Questa sezione prevale sulle precedenti note di sviluppo riportate sotto.

Supabase ha 15 migrazioni fino a 20261230000300_club_access.sql. Consultazione pubblica, modifiche con Supabase Auth su invito e conferma email. Flavio è amministratore, gli altri 13 soci possono inserire e correggere risultati dopo attivazione. Inviti privati monouso. Verificare la consegna email prima di distribuire gli inviti. I profili locali sono separati. Non eseguire sul cloud gli script SQL di prova in supabase/staged.

## Accessi del club · prova locale isolata

In sviluppo usare esclusivamente http://127.0.0.1:5182/ con Vite in modalità dev. Il database delle prove è PostgreSQL 17 su 127.0.0.1, porta 55482, distinto dal progetto Supabase. L’avvio con node scripts/start-club-local.js riapre il portale e, finché Flavio non ha attivato il profilo, genera un nuovo invito monouso. Ogni nuovo avvio di questo script prima dell’attivazione sostituisce il precedente invito di Flavio. Non condividere la cartella work/club-auth del pacchetto, il file di attivazione, gli URL di invito o i file .env.

La copia contiene solo le tabelle sportive di consultazione, le maglie e gli articoli pubblicati. Non si sincronizza con Supabase. I risultati e gli account delle prove restano locali.

- Il visitatore può consultare tutte le pagine. L’accesso è disponibile dalla barra superiore.
- Flavio (p1) è amministratore. Dal menu Soci crea inviti monouso per i 13 soci, validi 48 ore solo su questo PC, e sospende o riattiva i profili. Non vengono inviate email. Per passare da un socio all’altro sullo stesso browser usare Esci prima dell’invito. Registro mostra le 100 modifiche più recenti con autore.
- I soci inseriscono e correggono i risultati, modificano la propria squadra e divisa. Solo l’amministratore può cancellare punteggi, anche indirettamente modificando i turni precedenti, gestire le altre iscrizioni e pubblicare articoli. Restano bloccati i 77 risultati originali della Coppa Italia.
- L’autenticazione di prova usa credenziali locali, sessioni di otto ore e inviti privati. Usare password di prova uniche. Le prove con node scripts/verify-access.js e node scripts/verify-club-login.js usano transazioni annullate. npm test e npm run build verificano l’app.





[Il sito del club](https://oltre-la-cortina-di-ferro.vercel.app/) gestisce iscrizioni, divise, calendario, risultati, classifiche e articoli storici. La grafica richiama i manifesti sportivi dell’Europa orientale degli anni Ottanta, con fondo carta, rosso mattone, verde scuro e caratteri condensati. Nei calendari e nelle classifiche la squadra è in evidenza e il giocatore compare sotto in corpo minore.

**Sito già pubblicato, prima della revisione degli accessi.** Chiunque abbia il link può modificare le iscrizioni, gestire i risultati di tutti e pubblicare articoli. I registri privati delle modifiche a iscrizioni e risultati non identificano la persona che ha eseguito l’operazione.

## Portale del club (fase 1 locale)

La home / presenta il banner e i tornei configurati in src/club.js. Lo stato segue le date italiane. La locandina apre il torneo con il suo tema originale. Restano validi i percorsi delle serie e dello storico. Il collegamento Club riporta alla home.

## Campionato 2027

| Voce | Formula |
| --- | --- |
| Partecipanti | 14 giocatori, 7 in Serie A e 7 in Serie B |
| Gironi | Andata e ritorno, una partita in casa e una in trasferta contro ogni avversario della stessa serie |
| Calendario | 14 giornate, 7 di andata e 7 di ritorno |
| Date | Lunedì dall’11 gennaio al 19 aprile 2027, con pausa il 29 marzo per Pasquetta |
| Per giornata | 3 incontri e un giocatore a riposo per serie |
| Per giocatore | 12 incontri e 2 riposi |
| Totale | 42 incontri per serie, 84 complessivi |
| Punteggio | 3 punti per la vittoria, 1 per il pareggio, 0 per la sconfitta |
| Passaggi di serie | Le ultime due della A retrocedono e le prime due della B salgono in A |

### Partecipanti e squadre

La tabella riporta le assegnazioni verificate al momento dell’aggiornamento. Per le assegnazioni correnti consultare Supabase.

| Serie A | Squadra | Serie B | Squadra |
| --- | --- | --- | --- |
| Flavio | Dinamo Dresda | Salvi | Hansa Rostock |
| Rudy | Ferencvaros | Carmelo | Zalgiris Vilnius |
| Andrea | Universitatea Craiova | Omar | Torpedo Mosca |
| Bono | Stella Rossa Belgrado | Leo | Stahl Eisen |
| Grifo | Slavia Praga | Giulio | Magdeburgo |
| Flanik | Dinamo Kiev | Diego | Dinamo Tbilisi |
| Begnozzi | Lokomotiv Moskov | Mirko | FC Sportul Studențesc București |

### Iscrizioni e conferme

Dalla pagina del torneo (`/oltre-la-cortina-di-ferro` nel portale locale) si può confermare un partecipante assegnandogli una squadra, modificare squadra e divisa, lasciare la risposta in attesa o registrare una rinuncia. Il nome della squadra deve essere unico e contenere da 1 a 60 caratteri. Si può aggiornare l’elenco ed esportare le iscrizioni in CSV.

Con 14 confermati la home mostra i primi sette del ranking in A e i successivi sette in B. Con meno conferme mostra l’elenco filtrabile per stato. Il calendario approvato e pubblicato resta fisso anche se cambia una risposta.

### Calendario, risultati e classifica

Le pagine [Serie A](https://oltre-la-cortina-di-ferro.vercel.app/serie-a) e [Serie B](https://oltre-la-cortina-di-ferro.vercel.app/serie-b) hanno calendari e classifiche separati.

- **Calendario** — Si possono vedere tutte le giornate o filtrare per andata e ritorno. Ogni giornata indica data, abbinamenti, giocatore a riposo e numero di incontri disputati.
- **Risultati** — Aprendo una partita si può inserire, correggere o cancellare il risultato. Entrambi i punteggi devono essere interi da 0 a 99. Una partita senza risultato completo resta da giocare. Uno 0–0 registrato vale un pareggio.
- **Classifica** — A ogni aggiornamento il sito ricalcola punti, gare giocate, vittorie, pareggi, sconfitte, gol fatti e subiti e differenza reti dai risultati validi. Una correzione sostituisce il punteggio precedente. Il filtro del calendario non cambia la classifica.
- **Parità** — L’ordine provvisorio considera punti, differenza reti e gol fatti. A parità completa le squadre condividono la posizione. Dopo il primo risultato, il sito evidenzia le zone di promozione e retrocessione evitando di dividere gruppi a pari merito a cavallo della soglia. I criteri definitivi di spareggio restano da concordare.

### Sincronizzazione tra dispositivi

Supabase Realtime notifica le modifiche a `league_matches` per la serie aperta. La pagina mostra «In diretta» dopo la conferma della sottoscrizione. Rilegge rose e partite a ogni notifica, ogni 15 secondi mentre la scheda è visibile, al ritorno sulla scheda e con il pulsante **Aggiorna**.

Quando un’iscrizione confermata cambia squadra o divisa, il trigger `sync_team_2027` aggiorna la relativa voce in `league_entries` per la stagione `2027`. Calendario e classifica mostrano i nuovi dati alla lettura successiva. Serie, abbinamenti, risultati e stagione archiviata `2027-original` restano invariati.

## Omini e divise

Scrivendo una squadra durante l'assegnazione appare un omino Subbuteo SVG, aggiornato in tempo reale. Il catalogo iniziale in Supabase contiene Spartak Mosca 1987/88 e Dynamo Dresda 1988/89, riconosciute anche tramite alias (ad esempio Dinamo Dresda). Le fonti delle maglie sono collegate nell'editor. Si tratta di ricostruzioni stilizzate: pantaloncini, calzettoni e dettagli possono essere corretti dall'utente.

Il catalogo documentato comprende anche Ferencváros 1986/87, Dinamo Kiev 1985/86 e Hansa Rostock 1989/90. Le vecchie divise neutre di queste squadre sono state aggiornate nel database, mantenendo nomi e conferme.

Per le altre squadre l'editor avvia una ricerca online dopo una breve pausa nella digitazione, tramite la funzione Vercel `api/kit-search.js`. Cerca pagine stagionali su Wikipedia in italiano e inglese, ricava i colori leggibili e collega la fonte. Non usa maglie attuali come se fossero anni Ottanta e non garantisce di trovare tutte le squadre o riprodurre motivi complessi: se i dati non sono utilizzabili, mostra la mancata corrispondenza e richiede una personalizzazione. Il salvataggio rimane disabilitato finché la divisa non è trovata o scelta manualmente. Non servono nuove chiavi API o credenziali private nella funzione.

Colori di maglia, dettagli, pantaloncini e calzettoni sono modificabili; motivi disponibili: tinta unita, strisce verticali/orizzontali, fascia sul petto o diagonale. Stagione e variante si salvano con la conferma. Il catalogo è pubblico in lettura e protetto dalle modifiche anonime; le divise dei giocatori seguono il modello pubblico delle conferme. Per provare le ricerche online in locale serve il runtime Vercel (il solo server Vite non serve la cartella API).

## Archivio storico e scrittura manuale

`/storia-dei-campionati` legge gli articoli pubblicati da `historical_articles`. Il pulsante **Scrivi un articolo** apre titolo, paese, stagione, sommario, testo e sezioni facoltative per commento, regole, classifica e fonti. L'anteprima precede la pubblicazione; la bozza resta nel localStorage del browser. Il sito mantiene la modalità pubblica senza login concordata: chi ha il link può pubblicare. Il testo viene reso come testo semplice con escaping HTML, i link devono usare HTTPS. Il DB consente l'inserimento solo attraverso la funzione validata `publish_historical_article`, senza scritture dirette sulle tabelle.

Il primo articolo, Germania Est 1987/88, è stato preparato e verificato sulle classifiche RSSSF. Nessun modello AI è collegato, nessun credito è stato attivato e nessun articolo viene generato in autonomia. Le funzioni del precedente prototipo automatico sono revocate dalla migrazione manuale.

`vercel.json` programma esclusivamente una lettura giornaliera alle 07:17 UTC (`/api/editorial-cron`). Configurare `CRON_SECRET` come Secret di produzione, senza prefisso VITE_. Il controllo usa il solo accesso pubblico in lettura, non pubblica contenuti e non usa AI. L'attività giornaliera aiuta contro l'inattività Supabase Free ma non garantisce che il progetto non venga sospeso. Vercel Hobby può eseguire il controllo nell'ora pianificata anziché al minuto esatto.

## Sviluppo locale

Il frontend usa Vite e JavaScript, con il client Supabase e funzioni server su Vercel. Eseguire i comandi dalla radice del repository (`outputs/subbuteo` nel pacchetto portatile) con Node.js 22 o successivo.

```sh
npm ci
npm test
npm run dev
```

Per la build di produzione usare `npm run build` e per l’anteprima locale `npm run preview`. Senza configurazione Supabase la pagina del torneo usa una demo locale delle iscrizioni salvata nel browser. I dati della demo non vengono trasferiti al database. Calendari e risultati richiedono Supabase.

## Supabase e protezione dei dati

- In `.env.local` configurare `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` come in `.env.example`. Nel frontend usare solo la chiave pubblicabile.
- Per gli strumenti PostgreSQL usare `.env.database.local` con `DATABASE_URL` del Session pooler e `DATABASE_CA_FILE=supabase/ca.crt`. Il certificato CA è pubblico. Tenere le credenziali e tutti i file di configurazione locali fuori da Git.
- Le tabelle usano Row Level Security (RLS). Le scritture pubbliche passano da funzioni validate. Nomi dei giocatori, ranking e registri privati sono protetti. Le versioni delle iscrizioni e dei risultati evitano sovrascritture concorrenti. La funzione `save_match_result` registra le modifiche in `match_result_events` e le variazioni delle iscrizioni sono tracciate in `registration_events`.

### Verifiche e migrazioni

`npm run db:check` verifica la connessione in sola lettura. Prima di intervenire verificare anche i dati effettivi della stagione su Supabase. L’ultima migrazione applicata alla data di questa revisione è `20261230000200_fa_cup_1982.sql`.

Per cambiare lo schema aggiungere una nuova migrazione incrementale in `supabase/migrations`. Conservare le migrazioni applicate, lo storico e gli abbinamenti approvati. Solo per un aggiornamento autorizzato usare `npm run db:migrate`. Il runner applica le migrazioni in ordine e in transazione, controlla i checksum in `scb_schema_migrations` e impedisce esecuzioni concorrenti. Non alternarlo alla CLI Supabase e non eseguire il vecchio `schema.sql` o gli script di inizializzazione sul database esistente.

### Test

`npm test` esegue i test locali di iscrizioni, divise, ricerca, calendario, classifiche e archivio storico. Le verifiche di integrazione seguenti effettuano scritture di prova e vanno eseguite separatamente dai controlli in sola lettura.

| Comando | Verifica |
| --- | --- |
| `node --env-file=.env.database.local scripts/verify-database.js` | Conferme, revoche, permessi, duplicati, audit e conflitti con rollback |
| `node --env-file=.env.database.local scripts/verify-editorial.js` | Pubblicazione manuale, permessi e disattivazione della generazione automatica con rollback |
| `node --env-file=.env.database.local scripts/verify-league.js` | Gestione dei risultati in una transazione annullata |
| `node --env-file=.env.local --env-file=.env.database.local scripts/verify-league-realtime.js` | Sincronizzazione tra due client su una stagione temporanea, con rimozione dei dati di prova |

Non inserire risultati fittizi nelle gare reali.

## GitHub e Vercel

Il [repository GitHub](https://github.com/FlavioFirmo69/oltre-la-cortina-di-ferro) è collegato al progetto Vercel esistente. Gli aggiornamenti del branch di produzione `mslearn-tailspin-spacegame-web` avviano il deploy. Vercel usa Vite, il comando `npm run build` e la directory `dist`. La build non applica migrazioni e non richiede credenziali PostgreSQL. Le riscritture in `vercel.json` consentono l’accesso diretto alle pagine delle serie e dell’archivio.

## Materiale stampabile

Nel pacchetto portatile, dalla cartella principale del progetto, sono disponibili due PDF da stampare in orizzontale al 100%.

- `output/pdf/Tabelloni-club-2027-A3.pdf` — due fogli, uno per serie, con calendario e spazi per risultati, classifica e punti cumulativi.
- `output/pdf/Calendario-e-classifiche-2027-A4.pdf` — quattro pagine con calendari e classifiche.

Il generatore aggiornato usa PDFKit e si esegue con `node work/print-2027.cjs` dalla cartella principale del pacchetto. Prima di rigenerare i PDF confrontare `work/league-print-data.json` con Supabase. Il file di stampa è una copia statica dei dati.


## Coppa Italia 1982 · Supabase

La seconda locandina apre /coppa-italia-1982. Nessuna assegnazione ai soci. Nei gironi solo Cagliari–Ascoli, Monza–Roma e Pisa–Atalanta sono modificabili su Supabase senza login. Esportazione JSON disponibile per tutto il torneo. src/coppa.json contiene gli otto gironi dal Foglio1 di Coppa italia 82.xlsx (K:N), 77 risultati e tre gare con entrambi i gol nulli. Due punti per vittoria, uno per pareggio. Prime due agli ottavi, prime contro seconde. A pari punti contano scontro diretto (punti negli scontri reciproci per più squadre), differenza reti generale e gol fatti. Genoa primo e Foggia secondo nel girone 6 per decisione del club. Tabellone Fase Finale 1982.pdf recepito in src/coppa-round.js. Quarti O1–O3, O5–O7, O2–O4, O6–O8. Pisa primo, seconde G7 e G8 dinamiche.

Fase finale a gara singola. Inserimento, modifica e cancellazione quando entrambe le squadre sono note. A parità di gol servono i rigori separati. Avanzamento automatico fino al titolo. Le correzioni che cambiano gli abbinamenti richiedono conferma prima di rimuovere i risultati dipendenti. I dati locali precedenti restano sul dispositivo e non sovrascrivono il cloud.

La migrazione 20261230000100_coppa_1982.sql ha caricato 95 gare in cup82_matches (80 dei gironi e 15 della fase finale). Al trasferimento 77 risultati effettivi e 18 gare vuote. Lettura pubblica, scritture tramite save_cup82 con controllo di revisione, propagazione e rigori. Il registro privato cup82_history conserva i valori precedenti e successivi. Realtime, rilettura ogni 15 secondi e al ritorno sulla pagina. Tutte le istanze collegate al progetto, incluso il sito locale, scrivono sul database reale.

Verifiche dalla radice dell’app con node --env-file=.env.local scripts/check-cup82-clients.js (due lettori e rifiuto versione obsoleta) e node --env-file=.env.database.local scripts/verify-cup82.js (transazione con rollback). Non salvare risultati simulati dal browser.

## FA Cup 1982 · Supabase

La pagina /fa-cup-1982 usa la migrazione 20261230000200_fa_cup_1982.sql. Il frontend resta locale finché il club non autorizza la pubblicazione. Le modifiche salvate dalla pagina locale sono reali e condivise.

- fa82_teams conserva 64 squadre, i codici delle maglie e le 13 proprietà iniziali tramite owner_id collegato a candidates. I 14 iscritti sono i soci confermati del club. Giulio non ha una squadra nella FA Cup.
- fa82_matches contiene 63 incontri. Le gare 1–32 seguono la locandina. Le gare 33–48 separano le 12 partite con proprietari attuali. Le successive usano le coppie consecutive fino alla finale 63. Al trasferimento non risultavano punteggi nel browser del club.
- Il client verifica la corrispondenza con src/fa-bracket.js. La funzione save_fa82 controlla revisione, avversari e punteggi. Gara singola con rigori separati se il punteggio è pari. Un cambio di vincente annulla solo i risultati dipendenti, dopo conferma nella pagina. fa82_history conserva lo storico privato con data e valori prima e dopo.
- Accesso senza login come per la Coppa Italia. Realtime, controllo ogni 15 secondi e al ritorno sulla pagina. L’archivio precedente scb:fa-cup-1982:v1 viene solo confrontato. Eventuali differenze sono mostrate senza sovrascrivere Supabase.
- Verifiche dalla cartella dell’app con node --env-file=.env.local scripts/check-fa82-clients.js e node --env-file=.env.database.local scripts/verify-fa82.js (simulazione con rollback). Non registrare punteggi di prova dal browser.

## Assegnazioni FA Cup

FA Cup 1982 · Migrazione 20261230000400_fa82_owners.sql applicata. Con la migrazione 20261230000500_fa82_members.sql anche i soci abilitati possono scegliere un giocatore per le squadre libere. Solo l’amministratore può cambiare o rimuovere le nuove assegnazioni. Le 13 assegnazioni di partenza sono fisse. La scelta vale per tutto il torneo, non è obbligatoria e non modifica gli incontri. Sincronizzazione Realtime e registro attivi. Test locale con node scripts/verify-fa-owners.js.
