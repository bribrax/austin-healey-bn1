// Import groupé : un .zip préparé (manifest.json + fichiers) ajoute d'un coup archives, événements et fiches de pièces.
import { echap, dateFr, toast } from "./util.js";

let chargement = null;
function chargerJSZip() {
  if (window.JSZip) return Promise.resolve(window.JSZip);
  if (!chargement) chargement = new Promise((ok, ko) => {
    const s = document.createElement("script");
    s.src = new URL("./vendor/jszip.min.js", import.meta.url).href;
    s.onload = () => ok(window.JSZip); s.onerror = () => ko(new Error("Chargement de JSZip impossible."));
    document.head.appendChild(s);
  });
  return chargement;
}

const lireData = (zip, chemin, type) => {
  const f = zip.file(chemin);
  if (!f) throw new Error(`Fichier manquant dans le lot : ${chemin}`);
  return f.async(type);
};

export async function ouvrirImport(fichier, { db, apres }) {
  let zip, m;
  try {
    const JSZip = await chargerJSZip();
    zip = await JSZip.loadAsync(fichier);
    m = JSON.parse(await lireData(zip, "manifest.json", "string"));
    if (m.format !== "carnet-austin-healey") throw new Error("Ce .zip n'est pas un lot pour ce carnet.");
  } catch (e) { alert("Lot illisible : " + e.message); return; }

  // ce qui existe déjà, pour ne pas importer deux fois
  const [archives, chrono] = await Promise.all([db.lister("archives").catch(() => []), db.lister("chronologie").catch(() => [])]);
  const dejaA = new Set(archives.map((a) => a.titre));
  const dejaC = new Set(chrono.map((c) => `${c.date}|${c.titre}`));
  const A = (m.archives || []).map((a) => ({ ...a, deja: dejaA.has(a.titre) }));
  const C = (m.chronologie || []).map((c) => ({ ...c, deja: dejaC.has(`${c.date}|${c.titre}`) }));
  const P = m.pieces || [];
  const groupesP = [];               // les pièces avec les mêmes valeurs forment une seule intervention
  P.forEach((p) => {
    const g = groupesP.find((x) => x.etat === p.etat && x.date === p.date && x.note === p.note);
    g ? g.pieces.push(p) : groupesP.push({ etat: p.etat, date: p.date, note: p.note, pieces: [p] });
  });

  const d = document.createElement("dialog");
  d.className = "fenetre import";
  d.innerHTML = `
    <form method="dialog" class="formulaire">
      <h3>Importer un lot</h3>
      <p class="info">Décochez ce que vous ne voulez pas ajouter. Ce qui est déjà dans le carnet est décoché.</p>
      <h4 class="import__titre">Archives <span class="mono">${A.length}</span></h4>
      <ul class="import__liste">${A.map((a, i) => `
        <li><label><input type="checkbox" data-a="${i}" ${a.deja ? "" : "checked"}>
          <span><b>${echap(a.titre)}</b><small class="mono">${echap(dateFr(a.date) || "sans date")} · ${echap(a.type)} · PDF ${a.pages} p.${a.deja ? " · déjà présent" : ""}</small></span></label></li>`).join("")}</ul>
      ${C.length ? `<h4 class="import__titre">Chronologie <span class="mono">${C.length}</span></h4>
      <ul class="import__liste">${C.map((c, i) => `
        <li><label><input type="checkbox" data-c="${i}" ${c.deja ? "" : "checked"}>
          <span><b>${echap(c.titre)}</b><small class="mono">${echap(dateFr(c.date))}${c.deja ? " · déjà présent" : ""}</small></span></label></li>`).join("")}</ul>` : ""}
      ${groupesP.length ? `<h4 class="import__titre">Atelier <span class="mono">${P.length} pièces</span></h4>
      <ul class="import__liste">${groupesP.map((g, i) => `
        <li><label><input type="checkbox" data-p="${i}" checked>
          <span><b>${echap(g.etat)} · ${g.pieces.length} pièce${g.pieces.length > 1 ? "s" : ""}</b><small>${echap(g.note)}</small></span></label></li>`).join("")}</ul>` : ""}
      <div class="progression" hidden><span></span></div>
      <p class="info import__etat" hidden></p>
      <div class="actions">
        <button class="bouton" type="button" data-annuler>Annuler</button>
        <button class="bouton bouton--plein" type="button" data-go>Importer</button>
      </div>
    </form>`;
  document.body.appendChild(d);
  d.showModal();
  const fermer = () => { d.close(); d.remove(); };
  d.querySelector("[data-annuler]").onclick = fermer;
  d.addEventListener("cancel", (e) => { if (enCours) e.preventDefault(); });

  let enCours = false;
  d.querySelector("[data-go]").onclick = async () => {
    const choisisA = A.filter((_, i) => d.querySelector(`[data-a="${i}"]`).checked);
    const choisisC = C.filter((_, i) => d.querySelector(`[data-c="${i}"]`)?.checked);
    const choisisP = groupesP.filter((_, i) => d.querySelector(`[data-p="${i}"]`)?.checked);
    const total = choisisA.length + choisisC.length + choisisP.length;
    if (!total) { fermer(); return; }
    enCours = true;
    d.querySelectorAll("input, button").forEach((x) => x.disabled = true);
    const prog = d.querySelector(".progression"), barre = prog.querySelector("span"), etat = d.querySelector(".import__etat");
    prog.hidden = false; etat.hidden = false;
    let fait = 0;
    const avance = (txt) => { fait++; barre.style.width = Math.round(fait / total * 100) + "%"; etat.textContent = txt; };
    try {
      for (const a of choisisA) {
        etat.textContent = `Envoi : ${a.titre}…`;
        const [pdf, mini] = await Promise.all([lireData(zip, a.fichier, "base64"), lireData(zip, a.miniature, "base64")]);
        const nomFichier = a.fichier.split("/").pop();
        await db.ajouterAvecFichier("archives", {
          titre: a.titre, date: a.date || "", type: a.type, description: a.description || "",
          image: "data:image/jpeg;base64," + mini,
          fichier: { nom: nomFichier, taille: Math.round(pdf.length * 3 / 4), pages: a.pages, mime: "application/pdf" }
        }, pdf);
        avance(`Ajouté : ${a.titre}`);
      }
      for (const c of choisisC) {
        await db.ajouter("chronologie", { date: c.date, titre: c.titre, texte: c.texte || "", source: c.source || "" });
        avance(`Événement ajouté : ${c.titre}`);
      }
      for (const g of choisisP) {
        const ids = g.pieces.map((p) => p.id);
        if (ids.length > 1) await db.enregistrerPlusieurs(ids, { etat: g.etat, date: g.date, note: g.note });
        else await db.enregistrerPiece(ids[0], { etat: g.etat, date: g.date, note: g.note });
        avance(`Atelier : ${g.pieces.length} pièce(s) mise(s) à jour`);
      }
      fermer();
      toast(`Lot importé : ${choisisA.length} documents, ${choisisC.length} événements, ${choisisP.reduce((t, g) => t + g.pieces.length, 0)} pièces`);
      apres && apres();
    } catch (e) {
      enCours = false;
      etat.textContent = `Arrêt après ${fait} élément(s) : ${db.messageErreur(e)}. Relancez l'import : ce qui est déjà ajouté sera décoché.`;
      d.querySelector("[data-annuler]").disabled = false;
      apres && apres();
    }
  };
}
