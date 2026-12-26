// Carnet imprimable : tout le site en un livret, à enregistrer en PDF depuis la fenêtre d'impression.
import { echap, dateFr, quandFr, prenom } from "./util.js?v=202612261848";
import { COULEURS, ORDRE, bilan, barre, journal } from "./atelier.js?v=202612261848";
import { REPERES } from "./chrono.js?v=202612261848";
import { TROPHEES, mesures } from "./trophees.js?v=202612261848";
import { dessin } from "./stickers.js?v=202612261848";

const PARTIES = [
  ["etat", "État de la voiture"],
  ["journal", "Journal des interventions"],
  ["pieces", "Pièces renseignées"],
  ["chrono", "Chronologie"],
  ["archives", "Archives"],
  ["rallyes", "Rallyes et sorties"],
  ["trophees", "Trophées"]
];
const choix = Object.fromEntries(PARTIES.map(([k]) => [k, true]));

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
const legende = (b) => `<ul class="legende">${ORDRE.map((e) => `
  <li><span class="legende__pastille" style="background:${COULEURS[e]}"></span>${echap(e)} <b class="mono">${b.c[e]}</b></li>`).join("")}</ul>`;
const titre = (n, t) => `<h2 class="livret__titre"><span class="mono">${String(n).padStart(2, "0")}</span>${t}</h2>`;

export async function vueCarnet(vue, { db, sections, zones, etats }) {
  vue.innerHTML = `<section class="section"><p class="info">Préparation du carnet…</p></section>`;
  const sur = async (nom) => { if (!db) return []; try { return await db.lister(nom); } catch { return []; } };
  const [chrono, archives, stickers, m] = await Promise.all([sur("chronologie"), sur("archives"), sur("stickers"), mesures(db)]);
  const parDate = (a, b) => String(a.date || "").localeCompare(String(b.date || ""));
  archives.sort(parDate); stickers.sort(parDate);
  const evenements = [...REPERES, ...chrono].sort(parDate);
  const entrees = journal(sections, etats);
  const g = bilan(sections.flatMap((s) => s.pieces), etats);
  const trophees = TROPHEES.map((t) => ({ ...t, val: Math.min(m[t.mesure] || 0, t.cible) })).map((t) => ({ ...t, gagne: t.val >= t.cible }));
  const renseignees = sections.map((s) => ({ s, pieces: s.pieces.filter((p) => !p.hors && etats[p.id]?.etat) })).filter((x) => x.pieces.length);
  const aujourdhui = new Date().toLocaleDateString("fr-CH", { day: "numeric", month: "long", year: "numeric" });

  const blocs = {
    etat: () => `
      <div class="livret__bilan">
        <div class="jauge-ronde" style="--p:${g.pct}"><span><b>${g.pct}</b><small>%</small></span></div>
        <div><p>${pluriel(g.renseignees, "pièce")} renseignée${g.renseignees > 1 ? "s" : ""} sur ${g.total} (pièces BN1 du Parts List).</p>${barre(g)}${legende(g)}</div>
      </div>
      <table class="livret__table">
        <thead><tr><th>Zone</th><th>Renseignées</th><th class="livret__col-barre">Répartition</th><th>%</th></tr></thead>
        <tbody>${zones.map((z) => {
          const b = bilan(sections.filter((s) => s.zone === z.id).flatMap((s) => s.pieces), etats);
          return `<tr><td>${z.n}. ${echap(z.nom)}</td><td class="mono">${b.renseignees} / ${b.total}</td><td class="livret__col-barre">${barre(b, { fine: true })}</td><td class="mono">${b.pct} %</td></tr>`;
        }).join("")}</tbody>
      </table>`,

    journal: () => entrees.length ? `
      <table class="livret__table">
        <thead><tr><th>Date</th><th>État</th><th>Pièces</th><th>Note</th></tr></thead>
        <tbody>${entrees.map((e) => {
          const noms = e.pieces.map((p) => p.nom);
          return `<tr>
            <td class="mono">${echap(dateFr(e.date || e.quand.slice(0, 10)))}</td>
            <td><span class="etiquette-etat" style="--c:${COULEURS[e.etat] || "#B9B3A8"}">${echap(e.etat)}</span></td>
            <td>${noms.length > 1 ? `<b>${noms.length} pièces</b> : ` : ""}${echap(noms.slice(0, 8).join(", "))}${noms.length > 8 ? ` <i>et ${noms.length - 8} autres</i>` : ""}</td>
            <td>${echap(e.note || "")}<div class="livret__meta mono">Saisi le ${echap(quandFr(e.quand))}${e.par ? " par " + echap(prenom(e.par)) : ""}</div></td>
          </tr>`;
        }).join("")}</tbody>
      </table>` : `<p class="info">Aucune intervention notée pour l'instant.</p>`,

    pieces: () => renseignees.length ? renseignees.map(({ s, pieces }) => `
      <h3 class="livret__sous-titre">${echap(s.nom)} <span class="mono">${pieces.length}</span></h3>
      <table class="livret__table livret__table--serree">
        <thead><tr><th>Pièce</th><th>Réf.</th><th>État</th><th>Date</th><th>Note</th></tr></thead>
        <tbody>${pieces.map((p) => { const d = etats[p.id]; return `<tr>
          <td>${echap(p.desc)}</td><td class="mono">${echap(p.ref)}</td>
          <td><span class="etiquette-etat" style="--c:${COULEURS[d.etat] || "#B9B3A8"}">${echap(d.etat)}</span></td>
          <td class="mono">${echap(dateFr(d.date) || "—")}</td><td>${echap(d.note || "")}</td></tr>`; }).join("")}</tbody>
      </table>`).join("") : `<p class="info">Aucune pièce renseignée pour l'instant.</p>`,

    chrono: () => `<ol class="livret__frise">${evenements.map((e) => `
      <li><span class="mono">${echap(dateFr(e.date))}</span><div><strong>${echap(e.titre)}</strong>${e.texte ? `<p>${echap(e.texte)}</p>` : ""}${e.source ? `<p class="livret__meta mono">${echap(e.source)}</p>` : ""}</div></li>`).join("")}</ol>`,

    archives: () => archives.length ? `<div class="livret__archives">${archives.map((d) => `
      <figure class="livret__doc">
        <img src="${d.image}" alt="">
        <figcaption>
          <strong>${echap(d.titre)}</strong>
          <span class="mono">${echap(dateFr(d.date) || "Date inconnue")} · ${echap(d.type || "")}</span>
          ${d.fichier ? `<span class="mono">PDF · ${pluriel(d.fichier.pages || 1, "page")}, à lire en entier sur le site</span>` : ""}
          ${d.description ? `<p>${echap(d.description)}</p>` : ""}
        </figcaption>
      </figure>`).join("")}</div>` : `<p class="info">Aucun document dans les archives pour l'instant.</p>`,

    rallyes: () => stickers.length ? `<div class="livret__rallyes">${stickers.map((st, i) => `
      <div class="livret__rallye">
        <div class="sticker sticker--${st.photo ? "photo" : st.forme || "plaque"}" style="--r:0deg;--dy:0px">${dessin(st, "c" + i)}</div>
        <div><strong>${echap(st.nom)}</strong><span class="mono">${echap([dateFr(st.date), st.lieu, st.type].filter(Boolean).join(" · "))}</span>${st.description ? `<p>${echap(st.description)}</p>` : ""}</div>
      </div>`).join("")}</div>` : `<p class="info">Aucun rallye ni sortie pour l'instant.</p>`,

    trophees: () => `<ul class="livret__trophees">${trophees.map((t) => `
      <li class="${t.gagne ? "gagne" : ""}"><span aria-hidden="true">${t.gagne ? "🏆" : "○"}</span><div><strong>${echap(t.nom)}</strong><span>${echap(t.but)}</span></div><span class="mono">${t.gagne ? "Obtenu" : `${t.val} / ${t.cible}`}</span></li>`).join("")}</ul>`
  };

  const rendreLivret = () => {
    let n = 0;
    return `
      <article class="livret">
        <section class="livret__couverture">
          <p class="surtitre">Carnet de la voiture</p>
          <h1>Austin-Healey 100</h1>
          <p class="livret__modele">BN1 · châssis L152 152</p>
          <img src="img/voiture.png" alt="">
          <p class="mono livret__edition">Édité le ${echap(aujourdhui)}</p>
        </section>
        ${PARTIES.filter(([k]) => choix[k]).map(([k, nom]) => `<section class="livret__partie livret__partie--${k}">${titre(++n, nom)}${blocs[k]()}</section>`).join("")}
        <p class="livret__fin mono">Version à jour sur ${echap(location.origin + location.pathname)}</p>
      </article>`;
  };

  vue.innerHTML = `
    <section class="section carnet-ecran">
      <p class="surtitre apparait">Export</p>
      <h2 class="apparait" style="--i:1">Le carnet en PDF</h2>
      <p class="chapo apparait" style="--i:2">Tout le carnet en un livret, à imprimer ou à garder en PDF.</p>
      <div class="carnet-outils apparait" style="--i:3">
        <div class="carnet-choix">${PARTIES.map(([k, nom]) => `<label><input type="checkbox" data-partie="${k}" ${choix[k] ? "checked" : ""}> ${nom}</label>`).join("")}</div>
        <button class="bouton bouton--plein" id="btn-imprimer">Imprimer / Enregistrer en PDF</button>
      </div>
      <div class="carnet-apercu apparait" style="--i:4" id="apercu-livret">${rendreLivret()}</div>
    </section>`;

  vue.querySelectorAll("[data-partie]").forEach((c) => c.onchange = () => {
    choix[c.dataset.partie] = c.checked;
    vue.querySelector("#apercu-livret").innerHTML = rendreLivret();
  });
  vue.querySelector("#btn-imprimer").onclick = async () => {
    await Promise.all([...vue.querySelectorAll(".livret img")].map((i) => i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })));
    const ancien = document.title;
    document.title = `Carnet Austin-Healey BN1 L152 152 - ${new Date().toISOString().slice(0, 10)}`;   // nom proposé pour le PDF
    window.print();
    document.title = ancien;
  };
}
