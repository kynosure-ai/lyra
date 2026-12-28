// src/cli.ts
import { readFileSync } from "node:fs";

// ../kb/src/classify.ts
var END = "fine";
function walk(tree, answers) {
  const byId = new Map(tree.nodes.map((n) => [n.id, n]));
  const flags = {};
  const path = [];
  let current = tree.start;
  for (let step = 0; step <= tree.nodes.length; step++) {
    if (current === END) return { flags, path, done: true, pending: null };
    const node = byId.get(current);
    if (!node) return { flags, path, done: false, pending: null };
    const chosen = Object.hasOwn(answers, node.id) ? answers[node.id] : void 0;
    const option = node.options.find((o) => o.id === chosen);
    if (!option) return { flags, path, done: false, pending: node.id };
    path.push(node.id);
    Object.assign(flags, option.set);
    current = option.next;
  }
  return { flags, path, done: false, pending: null };
}
function nextNode(tree, answers) {
  return walk(tree, answers).pending;
}
function partialFlags(tree, answers) {
  return walk(tree, answers).flags;
}
function classify(tree, answers) {
  const w = walk(tree, answers);
  if (!w.done || w.flags.role === void 0) return null;
  const art50 = w.flags.art50 ?? false;
  return {
    role: w.flags.role,
    // No option set a class: only the art. 50 answer tells transparency from minimal.
    risk_class: w.flags.risk_class ?? (art50 ? "transparency" : "minimal"),
    art50,
    legacy_system: w.flags.legacy_system ?? false,
    path: w.path
  };
}

// ../kb/src/result.ts
var CLASS_LABEL = {
  prohibited: "Pratica vietata",
  high_risk_annex_i: "Alto rischio (allegato I)",
  high_risk_annex_iii: "Alto rischio (allegato III)",
  annex_i_section_b: "Prodotto dell'allegato I, sezione B",
  art6_3_exempt: "Allegato III, non ad alto rischio (articolo 6, paragrafo 3)",
  transparency: "Obblighi di trasparenza",
  gpai: "Modello di IA per finalità generali",
  gpai_systemic: "Modello di IA per finalità generali con rischio sistemico",
  minimal: "Rischio minimo"
};
function classLabel(kb, riskClass) {
  const outcome = kb.tree.outcomes.find((o) => o.risk_class === riskClass);
  return outcome !== void 0 && isReviewed(outcome) ? outcome.title_it : CLASS_LABEL[riskClass];
}
var isReviewed = (r) => r.review.status === "rivisto";
function dateRecord(kb, ref, riskClass) {
  const id = typeof ref === "string" ? ref : riskClass === void 0 ? void 0 : ref?.[riskClass];
  return id === void 0 ? void 0 : kb.dates.find((d) => d.id === id);
}
var shownDate = (d) => d && isReviewed(d) ? d.date : null;
function articleNumber(article) {
  const m = /(\d+)/.exec(article);
  return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
}
var appliesToClass = (classes, c) => classes === "all" || classes.includes(c.risk_class);
function buildResult(kb, c) {
  const outcome = kb.tree.outcomes.find((o) => o.risk_class === c.risk_class);
  const outcomeShown = outcome !== void 0 && isReviewed(outcome);
  const keys = outcome ? outcome.warnings : ["non_parere"];
  const avvisi_it = keys.flatMap((k) => Object.hasOwn(kb.tree.avvisi, k) ? [kb.tree.avvisi[k]] : []);
  const head = {
    classification: c,
    title_it: classLabel(kb, c.risk_class),
    non_si_applica_it: outcome && outcomeShown ? [...outcome.non_si_applica_it] : [],
    avvisi_it
  };
  if (c.risk_class === "annex_i_section_b") return { ...head, items: [], presumptions: [], transitional: [] };
  const obligationMatches = (o) => o.roles.includes(c.role) && (appliesToClass(o.classes, c) || c.art50 && o.classes !== "all" && o.classes.includes("transparency"));
  const items = kb.obligations.filter(obligationMatches).map((o, position) => {
    const date = dateRecord(kb, o.applies_from, c.risk_class);
    const full = isReviewed(o);
    const sanction = full && o.sanction !== null ? kb.sanctions.find((s) => s.id === o.sanction) : void 0;
    const item = { id: o.id, article: o.article, applies_from: shownDate(date), detail: full ? "full" : "ref_only" };
    if (full) {
      item.title_it = o.title_it;
      item.summary_it = o.summary_it;
    }
    if (sanction && isReviewed(sanction)) item.sanction_it = sanction.label_it;
    return { item, sortDate: date?.date ?? null, position };
  });
  items.sort((a, b) => {
    if (a.sortDate !== b.sortDate) {
      if (a.sortDate === null) return 1;
      if (b.sortDate === null) return -1;
      return a.sortDate < b.sortDate ? -1 : 1;
    }
    return articleNumber(a.item.article) - articleNumber(b.item.article) || a.position - b.position;
  });
  const presumptions = kb.presumptions.filter((p) => p.roles.includes(c.role) && p.classes.includes(c.risk_class)).map((p) => isReviewed(p) ? { id: p.id, detail: "full", regime_it: p.regime_it, covers_it: p.covers_it, limits_it: p.limits_it } : { id: p.id, detail: "ref_only" });
  const transitional = kb.transitional.filter((t) => appliesToClass(t.classes, c) && (t.requires === void 0 || (t.requires === "legacy_system" ? c.legacy_system : c.art50))).map((t) => {
    const base = { id: t.id, locator: t.sources[0]?.locator ?? "", deadline: shownDate(dateRecord(kb, t.deadline, c.risk_class)) };
    return isReviewed(t) ? { ...base, detail: "full", rule_it: t.rule_it } : { ...base, detail: "ref_only" };
  });
  return { ...head, items: items.map((i) => i.item), presumptions, transitional };
}
function nodeDate(kb, nodeId, answers) {
  const node = kb.tree.nodes.find((n) => n.id === nodeId);
  if (!node || node.date_ref === void 0) return null;
  return shownDate(dateRecord(kb, node.date_ref, partialFlags(kb.tree, answers).risk_class));
}

// ../web/src/lib/data-it.ts
var MESI = [
  "gennaio",
  "febbraio",
  "marzo",
  "aprile",
  "maggio",
  "giugno",
  "luglio",
  "agosto",
  "settembre",
  "ottobre",
  "novembre",
  "dicembre"
];
function formatData(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const mese = MESI[Number(m[2]) - 1];
  return mese === void 0 ? iso : `${Number(m[3])} ${mese} ${m[1]}`;
}

// ../web/src/lib/ruoli.ts
var RUOLI = {
  provider: "Fornitore",
  deployer: "Deployer (chi usa il sistema sotto la propria autorità)",
  importer: "Importatore",
  distributor: "Distributore",
  gpai_provider: "Fornitore di un modello per finalità generali"
};

// src/motore.ts
var GIORNI_VALIDITA = 90;
var AGGIORNAMENTO = "https://kynosure.ai/lyra/";
var SENZA_DATA = "data non ancora verificata";
var SENZA_TESTO = "Il testo di questa voce non è ancora verificato.";
var IN_REVISIONE = "La sintesi di queste voci è in revisione.";
var SENZA_SANZIONE = "La base non indica una sanzione per queste voci:";
var NON_ESCLUSA = "Non significa che non ce ne sia una: può dipendere da un altro articolo o non essere ancora nella base.";
var siNo = (v) => v ? "sì" : "no";
var applicazione = (iso) => iso === null ? `Si applica: ${SENZA_DATA}` : `Si applica dal ${formatData(iso)}`;
function fonti(d, refs) {
  return [...new Set(refs.map((r) => r.source))].map((id) => {
    const fonte = d.kb.sources.find((s) => s.id === id);
    const locators = [...new Set(refs.filter((r) => r.source === id).map((r) => r.locator))].join("; ");
    return `Fonte: ${fonte?.title ?? id}, ${locators}. ${fonte?.url ?? ""}`.trim();
  });
}
function dataRivista(d, id) {
  const record = d.kb.dates.find((x) => x.id === id);
  return record?.review.status === "rivisto" ? record.date : null;
}
function regola(d, record, piena, termine) {
  const righe = piena ? [record.rule_it] : [`### ${record.sources[0]?.locator ?? ""}`, SENZA_TESTO];
  if (record.deadline !== void 0) righe.push(`Termine: ${termine === null ? SENZA_DATA : formatData(termine)}`);
  if (piena) righe.push(...fonti(d, record.sources));
  return righe;
}
var sezione = (titolo, voci) => voci.length === 0 ? [] : [[`## ${titolo}`], ...voci];
var TITOLO_TRANSITORIE = "Regole particolari e transitorie";
function transitorieDi(d, obblighi) {
  const suoi = obblighi.filter((o) => o.review.status === "rivisto");
  const tocca = (t) => suoi.some((o) => {
    const classi = t.classes;
    if (t.requires === "art50" && numeroArticolo(o) !== 50) return false;
    if (classi !== "all" && classi.every((c) => c === "gpai" || c === "gpai_systemic") && !o.roles.includes("gpai_provider")) return false;
    return classi === "all" || o.classes === "all" || o.classes.some((c) => classi.includes(c));
  });
  return d.kb.transitional.filter((t) => t.review.status === "rivisto" && tocca(t)).map((t) => regola(d, t, true, t.deadline === void 0 ? null : dataRivista(d, t.deadline)));
}
function sanzioni(d, obblighi) {
  if (obblighi.length === 0) return [];
  const riviste = d.kb.sanctions.filter((s) => s.review.status === "rivisto");
  const legata = (o) => o.review.status === "rivisto" ? riviste.find((s) => s.id === o.sanction) : void 0;
  const trovate = new Set(obblighi.map(legata));
  const voci = riviste.filter((s) => trovate.has(s)).map((s) => [`### ${s.label_it}`, s.rule_it, ...fonti(d, s.sources)]);
  const senza = [...new Set(obblighi.filter((o) => !legata(o)).map((o) => o.article))];
  if (senza.length > 0) voci.push([`${SENZA_SANZIONE} ${senza.join("; ")}.`, NON_ESCLUSA]);
  return [["## Sanzioni"], ...voci];
}
function eta(d, oggi) {
  const passati = Math.floor((oggi.getTime() - Date.parse(`${d.esportato_il}T00:00:00Z`)) / 864e5);
  const giorni = Math.max(0, passati);
  const righe = [`Dati esportati il ${formatData(d.esportato_il)}.`];
  if (giorni > GIORNI_VALIDITA) {
    righe.push(`Attenzione: questi dati hanno più di ${GIORNI_VALIDITA} giorni. Cerca una versione aggiornata su ${AGGIORNAMENTO}`);
  }
  return { giorni, righe };
}
var unisci = (blocchi) => blocchi.filter((b) => b.length > 0).map((b) => b.join("\n")).join("\n\n");
function domanda(d, r) {
  const id = nextNode(d.kb.tree, r);
  const nodo = d.kb.tree.nodes.find((n) => n.id === id);
  if (!nodo) return "COMPLETO: non ci sono altre domande, chiedi il risultato.";
  const righe = [`DOMANDA: ${nodo.id}`, nodo.question_it, "", nodo.help_it, "", `Articolo: ${nodo.article}`];
  if (nodo.date_ref !== void 0) {
    const data = nodeDate(d.kb, nodo.id, r);
    righe.push(`Data di riferimento: ${data === null ? SENZA_DATA : formatData(data)}`);
  }
  righe.push("", "Opzioni:", ...nodo.options.map((o) => `- ${o.id}: ${o.label_it}`));
  return righe.join("\n");
}
function risultato(d, r, oggi) {
  const c = classify(d.kb.tree, r);
  if (c === null) {
    return unisci([["INCOMPLETO: manca una risposta valida, quindi non c’è ancora un risultato."], [domanda(d, r)], eta(d, oggi).righe]);
  }
  const res = buildResult(d.kb, c);
  const obblighi = res.items.map((i) => {
    const righe = [`### ${i.detail === "full" ? i.title_it : i.article} [${i.id}]`];
    if (i.detail === "full") righe.push(`Articolo: ${i.article}`, i.summary_it);
    righe.push(applicazione(i.applies_from));
    if (i.sanction_it !== void 0) righe.push(i.sanction_it);
    if (i.detail === "full") righe.push(...fonti(d, d.kb.obligations.find((o) => o.id === i.id).sources));
    return righe;
  });
  const n = res.items.length;
  const elenco = n === 0 ? [] : [
    `## Elenco degli obblighi, da riportare per intero (${n})`,
    ...res.items.map((i, k) => `${k + 1}. ${i.detail === "full" ? `${i.title_it} — ${i.article}` : i.article} — ${applicazione(i.applies_from)}`)
  ];
  const presunzioni = res.presumptions.map((p) => {
    const record = d.kb.presumptions.find((x) => x.id === p.id);
    if (p.detail !== "full") return [`### ${record.sources[0]?.locator ?? ""}`, SENZA_TESTO];
    return [`### ${p.regime_it}`, p.covers_it, p.limits_it, ...fonti(d, record.sources)];
  });
  const transitorie = res.transitional.map((t) => regola(d, d.kb.transitional.find((x) => x.id === t.id), t.detail === "full", t.deadline));
  const { path, art50, legacy_system } = res.classification;
  const caso = ["## Il tuo caso", `Ruolo: ${RUOLI[res.classification.role]}`, `Classe di rischio: ${res.title_it}`];
  if (path.includes("trasparenza")) caso.push(`Trasparenza (articolo 50): ${siNo(art50)}`);
  if (path.includes("gia_sul_mercato")) caso.push(`Sistema già immesso sul mercato o in servizio: ${siNo(legacy_system)}`);
  const nota = legacy_system && transitorie.length > 0 ? [`Il sistema era già sul mercato o in servizio: prima di leggere le date qui sotto guarda «${TITOLO_TRANSITORIE}», più in basso.`] : [];
  const notaElenco = n > 0 && nota.length > 0 ? [`Attenzione: il sistema era già in uso. Le date dell’elenco vanno lette con «${TITOLO_TRANSITORIE}»: riporta quelle regole con le parole dello script, senza riassumerle.`] : [];
  return unisci([
    caso,
    ["## Obblighi che si applicano", ...nota, ...res.items.some((i) => i.detail === "ref_only") ? [IN_REVISIONE] : []],
    ...obblighi.length === 0 ? [["Nessun obbligo in elenco per il tuo ruolo e la tua classe."]] : obblighi,
    ...sanzioni(d, d.kb.obligations.filter((o) => res.items.some((i) => i.id === o.id))),
    ...sezione("Cosa non si applica", res.non_si_applica_it.length === 0 ? [] : [res.non_si_applica_it.map((t) => `- ${t}`)]),
    ...sezione("Riconosciuto dalla legge", presunzioni),
    ...sezione(TITOLO_TRANSITORIE, transitorie),
    ...sezione("Avvisi", res.avvisi_it.length === 0 ? [] : [res.avvisi_it.map((t) => `- ${t}`)]),
    elenco,
    notaElenco,
    eta(d, oggi).righe
  ]);
}
var numeroArticolo = (o) => Number(/^Art\.\s*(\d+)/.exec(o.article)?.[1]);
function dateObbligo(d, o) {
  if (typeof o.applies_from === "string") return [applicazione(dataRivista(d, o.applies_from))];
  return Object.entries(o.applies_from).map(([classe, id]) => `${applicazione(dataRivista(d, id))} (${classLabel(d.kb, classe)})`);
}
function articolo(d, n, oggi) {
  const obblighi = d.kb.obligations.filter((o) => numeroArticolo(o) === n);
  if (obblighi.length === 0) {
    return unisci([
      [`NON IN BASE: la base di Lyra non ha obblighi per l’articolo ${n}. Non significa che l’articolo non esista o non ti riguardi.`],
      eta(d, oggi).righe
    ]);
  }
  const voci = obblighi.map((o) => {
    if (o.review.status !== "rivisto") return [`### ${o.article} [${o.id}]`, ...dateObbligo(d, o)];
    const righe = [
      `### ${o.title_it} [${o.id}]`,
      `Articolo: ${o.article}`,
      o.summary_it,
      `Ruoli: ${o.roles.map((x) => RUOLI[x]).join("; ")}`,
      `Classi: ${o.classes === "all" ? "ogni sistema di IA, qualunque sia la classe" : o.classes.map((c) => classLabel(d.kb, c)).join("; ")}`,
      ...dateObbligo(d, o)
    ];
    const sanzione = d.kb.sanctions.find((s) => s.id === o.sanction);
    if (sanzione?.review.status === "rivisto") righe.push(sanzione.label_it);
    righe.push(...fonti(d, o.sources));
    return righe;
  });
  const titolo = [`## Articolo ${n}`, ...obblighi.some((o) => o.review.status !== "rivisto") ? [IN_REVISIONE] : []];
  return unisci([titolo, ...voci, ...sanzioni(d, obblighi), ...sezione(TITOLO_TRANSITORIE, transitorieDi(d, obblighi)), eta(d, oggi).righe]);
}
function info(d, oggi) {
  const numeri = [...new Set(d.kb.obligations.map(numeroArticolo))].sort((a, b) => a - b);
  const { giorni, righe } = eta(d, oggi);
  return unisci([
    ["## Dati di Lyra", `Età dei dati in giorni: ${giorni}`, `Articoli coperti: ${numeri.length}`, numeri.join(", ")],
    righe
  ]);
}

// src/cli.ts
var USO = `Comandi:
  node scripts/lyra.mjs domanda [nodo=opzione …]
  node scripts/lyra.mjs risultato [nodo=opzione …]
  node scripts/lyra.mjs articolo <numero>
  node scripts/lyra.mjs info`;
var UsoSbagliato = class extends Error {
};
function risposte(argomenti) {
  return Object.fromEntries(argomenti.map((a) => {
    const parti = a.split("=");
    if (parti.length !== 2 || !parti[0] || !parti[1]) throw new UsoSbagliato(`«${a}» non è nella forma nodo=opzione.`);
    return parti;
  }));
}
function ignorate(d, r) {
  const voci = Object.entries(r).filter(([nodo, opzione]) => !d.kb.tree.nodes.find((n) => n.id === nodo)?.options.some((o) => o.id === opzione)).map(([nodo, opzione]) => `«${nodo}=${opzione}»`);
  return voci.length === 0 ? "" : `ATTENZIONE, risposte sconosciute e ignorate: ${voci.join(", ")}.

`;
}
function esegui([comando, ...argomenti]) {
  const dati = () => JSON.parse(readFileSync(new URL("../dati/kb.json", import.meta.url), "utf8"));
  const oggi = /* @__PURE__ */ new Date();
  switch (comando) {
    case "domanda":
    case "risultato": {
      const [d, r] = [dati(), risposte(argomenti)];
      return ignorate(d, r) + (comando === "domanda" ? domanda(d, r) : risultato(d, r, oggi));
    }
    case "articolo":
      if (argomenti.length !== 1 || !/^[1-9]\d*$/.test(argomenti[0])) {
        throw new UsoSbagliato("«articolo» vuole un solo numero intero positivo.");
      }
      return articolo(dati(), Number(argomenti[0]), oggi);
    case "info":
      if (argomenti.length > 0) throw new UsoSbagliato("«info» non vuole argomenti.");
      return info(dati(), oggi);
    default:
      throw new UsoSbagliato(comando === void 0 ? "manca il comando." : `comando «${comando}» sconosciuto.`);
  }
}
try {
  process.stdout.write(`${esegui(process.argv.slice(2))}
`);
} catch (errore) {
  if (!(errore instanceof UsoSbagliato)) throw errore;
  process.stderr.write(`Uso sbagliato: ${errore.message}

${USO}
`);
  process.exitCode = 2;
}
