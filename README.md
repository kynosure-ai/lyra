# LYRA, l'AI Act dentro Claude

Lyra è una skill gratuita per Claude, in italiano. Ti dice che cosa ti chiede il regolamento europeo sull'intelligenza artificiale (AI Act), da quando, e su quale articolo si basa.

È fatta da [Kynosure](https://kynosure.ai).

## Che cosa fa

- **Classifica il tuo sistema di IA.** Ti fa le stesse domande del [Check gratuito](https://kynosure.ai/check/) e ti dice ruolo, classe di rischio, obblighi, date e sanzioni.
- **Spiega gli articoli** con testi riletti da una persona, ciascuno con la sua fonte.
- **Dice quando non sa.** Quello che non viene dalla nostra base di conoscenza è indicato come non verificato.

I risultati sono già calcolati, con regole scritte, e raccolti in pagine di testo: a risposte uguali corrisponde la stessa pagina. Claude fa le domande, apre la pagina giusta e spiega. Nel pacchetto non c'è nessun programma.

## Installazione

### Claude nel browser o nell'app

1. Scarica [`lyra-ai-act.zip`](https://kynosure.ai/lyra/lyra-ai-act.zip). Non serve aprirlo.
2. Nelle impostazioni di Claude, controlla che l'esecuzione di codice sia attiva.
3. Apri **Plugin** nella barra laterale, oppure **Personalizza** e poi **Skill**.
4. Premi il pulsante per aggiungere, scegli di caricare una skill (**Upload skill**) e seleziona il file. Se vedi solo **Upload plugin**, usa quella voce.

### Claude Code

```bash
claude plugin marketplace add kynosure-ai/lyra
claude plugin install lyra-ai-act@kynosure
```

Se l'hai già installata da kynosure.ai non serve cambiare: si aggiorna da lì.

## Esempi

> Usiamo un software che ordina i curriculum dei candidati. L'AI Act ci riguarda?

> Abbiamo messo un chatbot sul sito. Dobbiamo dire ai clienti che parlano con un'IA?

> Che cosa chiede l'articolo 26 a chi usa un sistema ad alto rischio?

## I tuoi dati

Lyra è fatta solo di testi: non usa la rete e non salva niente. Kynosure non riceve le tue domande né le tue risposte. La conversazione resta soggetta alle condizioni del tuo servizio Claude. Non servono dati personali né informazioni riservate: basta una descrizione generale del sistema.

## Limiti

- È un'informazione generale, **non un parere legale**. Per una decisione importante fatti seguire da un professionista.
- Copre solo l'AI Act e le norme italiane sulle sue sanzioni. Le sanzioni per i fornitori di modelli per finalità generali non ci sono ancora. Non copre NIS2, DORA, GDPR, CRA o norme ISO.
- Le norme cambiano. Ogni copia porta la data dei suoi dati e dopo 90 giorni ti avvisa di cercare la versione nuova su [kynosure.ai/lyra](https://kynosure.ai/lyra/).

## Licenza

I testi e i dati sono CC BY 4.0 ([LICENSE](LICENSE)): puoi riusarli, anche in azienda, citando «Kynosure, https://kynosure.ai». I marchi non sono compresi.

## Contatti

Le versioni nuove di Lyra si scaricano da [kynosure.ai/lyra](https://kynosure.ai/lyra/). Per errori, domande o suggerimenti: [info@kynosure.ai](mailto:info@kynosure.ai).
