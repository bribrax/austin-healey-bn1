// Atelier : tableau de bord de l'état de la voiture + journal des interventions.
import { echap, dateFr, quandFr, toast, confirmerSuppression, prenom, fenetreModifier } from "./util.js?v=202612261842";

export const COULEURS = {
  "D'origine": "#5A3820",
  "Restaurée": "#9C4F26",
  "Remplacée": "#C99A5B",
  "À vérifier": "#B9B3A8",
  "Manquante": "#1E1C1A"
};
export const ORDRE = ["D'origine", "Restaurée", "Remplacée", "À vérifier", "Manquante"];

// Compte les états d'une liste de pièces (les pièces BN2 ou d'une autre série ne comptent pas)
export function bilan(pieces, etats) {
  const c = Object.fromEntries(ORDRE.map((e) => [e, 0]));
  let total = 0;
  pieces.forEach((p) => {
    if (p.hors) return;
    total++;
    const e = etats[p.id]?.etat;
    if (e && e in c) c[e]++;
  });
  const renseignees = ORDRE.reduce((t, e) => t + c[e], 0);
  return { c, total, renseignees, pct: total ? Math.round((renseignees / total) * 100) : 0 };
}

export function barre(b, { fine = false } = {}) {
  const segs = ORDRE.filter((e) => b.c[e]).map((e) =>
    `<span style="flex:${b.c[e]};background:${COULEURS[e]}" title="${echap(e)} : ${b.c[e]}"></span>`).join("");
  return `<span class="barre-etat ${fine ? "barre-etat--fine" : ""}" role="img" aria-label="${b.renseignees} pièces renseignées sur ${b.total}">${segs}<span style="flex:${Math.max(0, b.total - b.renseignees)}"></span></span>`;
}

const legende = (b) => `<ul class="legende">${ORDRE.map((e) => `
  <li><span class="legende__pastille" style="background:${COULEURS[e]}"></span>${echap(e)} <b class="mono">${b.c[e]}</b></li>`).join("")}</ul>`;

// Regroupe les entrées d'historique : une modification groupée = une seule ligne du journal
export function journal(sections, etats) {
  const nomDe = {};
  sections.forEach((s) => s.pieces.forEach((p) => { nomDe[p.id] = { nom: p.desc, section: s }; }));
  const parCle = new Map();
  Object.entries(etats).forEach(([id, d]) => (d.historique || []).forEach((h) => {
    const cle = `${h.quand}|${h.par}|${h.etat}|${h.date}|${h.note}`;
    if (!parCle.has(cle)) parCle.set(cle, { ...h, pieces: [] });
    if (nomDe[id]) parCle.get(cle).pieces.push({ id, ...nomDe[id] });
  }));
  return [...parCle.values()].filter((e) => e.pieces.length)
    .sort((a, b) => (b.date || b.quand.slice(0, 10)).localeCompare(a.date || a.quand.slice(0, 10)) || b.quand.localeCompare(a.quand));
}

export function vueAtelier(vue, opts) {
  const { sections, zones, etats, connecte, db } = opts;
  const refaire = () => vueAtelier(vue, opts);
  const toutes = sections.flatMap((s) => s.pieces);
  const g = bilan(toutes, etats);
  const entrees = journal(sections, etats);

  vue.innerHTML = `
    <section class="section">
      <p class="surtitre apparait">Atelier</p>
      <h2 class="apparait" style="--i:1">L'état de la voiture</h2>
      <p class="chapo apparait" style="--i:2">Où en est chaque pièce : ${g.renseignees} suivie${g.renseignees > 1 ? "s" : ""} sur ${g.total}.</p>

      <div class="carte-bilan apparait" style="--i:3">
        <div class="jauge-ronde" style="--p:${g.pct}">
          <span><b>${g.pct}</b><small>%</small></span>
        </div>
        <div class="carte-bilan__texte">
          ${barre(g)}
          ${legende(g)}
        </div>
      </div>

      <p class="apparait" style="--i:4"><a class="bouton" href="#/carnet">Exporter le carnet en PDF</a></p>

      <h3 class="titre-bloc apparait" style="--i:4">Par zone</h3>
      <div class="grille-bilan">
        ${zones.map((z, i) => {
          const ss = sections.filter((s) => s.zone === z.id);
          const b = bilan(ss.flatMap((s) => s.pieces), etats);
          return `<a class="ligne-bilan apparait" style="--i:${i + 5}" href="#/zone/${z.id}">
            <span class="num">${z.n}</span>
            <span class="ligne-bilan__nom">${echap(z.nom)}<small class="mono">${b.renseignees} / ${b.total}</small></span>
            ${barre(b, { fine: true })}
            <span class="mono ligne-bilan__pct">${b.pct} %</span>
          </a>`;
        }).join("")}
      </div>

      <h3 class="titre-bloc apparait" style="--i:13">Journal des interventions</h3>
      ${entrees.length ? `<ol class="journal">
        ${entrees.map((e, i) => `
          <li class="journal__item apparait" style="--i:${Math.min(i + 14, 30)}">
            <span class="journal__date mono">${echap(e.date ? dateFr(e.date) : dateFr(e.quand.slice(0, 10)))}</span>
            <div class="journal__carte">
              <div class="journal__tete">
                <span class="etiquette-etat" style="--c:${COULEURS[e.etat] || "#B9B3A8"}">${echap(e.etat)}</span>
                <strong>${e.pieces.length > 1 ? `${e.pieces.length} pièces` : echap(e.pieces[0].nom)}</strong>
              </div>
              ${e.note ? `<p>${echap(e.note)}</p>` : ""}
              ${e.pieces.length > 1 ? `<details><summary>Voir les pièces</summary><ul class="journal__pieces">${e.pieces.slice(0, 200).map((p) => `<li><a href="#/section/${p.section.id}">${echap(p.nom)}</a> <span class="mono">· ${echap(p.section.nom)}</span></li>`).join("")}</ul></details>`
                : `<p class="mono journal__meta"><a href="#/section/${e.pieces[0].section.id}">${echap(e.pieces[0].section.nom)}</a></p>`}
              <p class="mono journal__meta">Saisi le ${echap(quandFr(e.quand))}${e.par ? " par " + echap(prenom(e.par)) : ""}${e.date ? "" : " · sans date d'intervention"}${connecte ? ` · <button class="lien-discret" data-modifier-j="${i}">Modifier</button> · <button class="lien-discret" data-retirer-j="${i}">Retirer</button>` : ""}</p>
            </div>
          </li>`).join("")}
      </ol>` : `<p class="info apparait" style="--i:14">${connecte ? "Aucune intervention pour l'instant : ouvrez une pièce, ou sélectionnez-en plusieurs, pour noter son état." : "Aucune intervention enregistrée pour l'instant."}</p>`}
    </section>`;

  // Modifier une intervention du journal = la même correction sur chacune de ses pièces
  vue.querySelectorAll("[data-modifier-j]").forEach((bt) => bt.onclick = async () => {
    const e = entrees[Number(bt.dataset.modifierJ)];
    const v = await fenetreModifier(e.pieces.length > 1 ? `Modifier l'intervention (${e.pieces.length} pièces)` : "Modifier l'intervention", [
      { name: "etat", label: "État", type: "select", options: ["À vérifier", "D'origine", "Restaurée", "Remplacée", "Manquante"], value: e.etat },
      { name: "date", label: "Date de l'intervention", value: e.date || "", placeholder: "1989, 1989-09 ou 1989-09-11", pattern: "\\d{4}(-\\d{2}(-\\d{2})?)?" },
      { name: "note", label: "Note", type: "textarea", value: e.note || "" }
    ]);
    if (!v) return;
    const avants = [];
    try {
      for (const p of e.pieces) {
        const r = await db.modifierEntree(p.id, e.quand, { etat: v.etat, date: v.date, note: v.note });
        if (r) { avants.push([p.id, r.avant]); etats[p.id] = r.apres; }
      }
      refaire();
      toast("Intervention modifiée", { annuler: async () => {
        for (const [id, avant] of avants) { await db.remettrePiece(id, avant); etats[id] = avant; }
        toast("Modification annulée"); refaire();
      } });
    } catch (err) { alert(db.messageErreur(err)); refaire(); }
  });

  // Retirer une intervention du journal = l'enlever de l'historique de chacune de ses pièces
  vue.querySelectorAll("[data-retirer-j]").forEach((bt) => bt.onclick = async () => {
    const e = entrees[Number(bt.dataset.retirerJ)];
    const quoi = e.pieces.length > 1 ? `l'intervention « ${e.etat} » sur ${e.pieces.length} pièces` : `l'intervention « ${e.etat} » sur ${e.pieces[0].nom}`;
    if (!(await confirmerSuppression(quoi, { verbe: "Retirer" }))) return;
    const avants = [];
    try {
      for (const p of e.pieces) {
        const r = await db.retirerEntrees(p.id, new Set([e.quand]));
        if (!r) continue;
        avants.push([p.id, r.avant]);
        if (r.apres) etats[p.id] = r.apres; else delete etats[p.id];
      }
      refaire();
      toast("Intervention retirée du journal", { annuler: async () => {
        for (const [id, avant] of avants) { await db.remettrePiece(id, avant); etats[id] = avant; }
        toast("Intervention rétablie"); refaire();
      } });
    } catch (err) { alert(db.messageErreur(err)); refaire(); }
  });
}
