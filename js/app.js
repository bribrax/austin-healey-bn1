// Navigation : voiture → zone → section (liste des pièces) → planche (vue éclatée).
// Routes : #/  ·  #/zone/<id>  ·  #/section/<id>  ·  #/planche/<code>[/<n>]
//          #/chronologie  ·  #/archives  ·  #/trophees

import { echap, dateFr, quandFr, mouvementReduit, toast, confirmerSuppression, prenom, fenetreModifier } from "./util.js?v=202612261848";
import { vueChronologie } from "./chrono.js?v=202612261848";
import { vueArchives } from "./archives.js?v=202612261848";
import { vueTrophees } from "./trophees.js?v=202612261848";
import { vueSouvenirs } from "./souvenirs.js?v=202612261848";
import { vueAtelier, bilan, barre } from "./atelier.js?v=202612261848";
import { vueCarnet } from "./carnet.js?v=202612261848";

const vue = document.getElementById("vue");
const compte = document.getElementById("compte");

let db = null;            // module Firebase, chargé à part pour que le site marche même hors ligne
let zones = [];
let sections = [];        // catalogue complet (Parts List)
let planches = {};        // vues éclatées interactives
const etats = {};         // id de pièce -> fiche Firestore
let etatsCharges = false;
let masquerBN2 = true;   // « Seulement les pièces de cette voiture » : masque BN2 et autres séries
const badge = (p) => p.hors ? ` <span class="badge" title="${echap(p.plage || "")}">${echap(p.hors)}</span>` : "";
let modeSelection = false;     // sélection multiple pour modifier plusieurs pièces d'un coup
const selection = new Set();

const ETATS = ["À vérifier", "D'origine", "Restaurée", "Remplacée", "Manquante"];

const chargerJSON = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(url); return r.json(); };
const section = (id) => sections.find((s) => s.id === id);
const numero = (code) => Number((code || "").replace(/^[A-Z]+/, ""));
const lettres = (code) => (code || "").replace(/\d+$/, "");

async function chargerEtats() {
  if (!db || etatsCharges) return;
  try { (await db.lister("pieces")).forEach((d) => { etats[d.id] = d; }); etatsCharges = true; } catch { /* lecture impossible */ }
}

function ariane(items) {
  return `<nav class="ariane apparait" aria-label="Fil d'Ariane">${items.map((it, i) =>
    (i ? `<span class="sep" aria-hidden="true">›</span>` : "") +
    (it.href ? `<a href="${it.href}">${echap(it.nom)}</a>` : `<span aria-current="page">${echap(it.nom)}</span>`)).join("")}</nav>`;
}

/* ---------- Compte ---------- */

function afficherCompte(u) {
  if (!db) { compte.innerHTML = ""; return; }
  if (!u) {
    compte.innerHTML = `<button class="bouton" id="btn-connexion">Se connecter</button>`;
    document.getElementById("btn-connexion").onclick = () => db.connecter().catch((e) => alert("Connexion impossible : " + e.message));
  } else {
    compte.innerHTML = `<span class="compte__nom">${echap(u.displayName || u.email)}</span><button class="bouton" id="btn-deco">Déconnexion</button>`;
    document.getElementById("btn-deco").onclick = () => db.deconnecter();
  }
}

/* ---------- Niveau 1 : la voiture ---------- */

function vueAccueil() {
  const nb = sections.reduce((t, s) => t + s.pieces.length, 0);
  const nbOk = sections.reduce((t, s) => t + s.pieces.filter((p) => !p.hors).length, 0);
  vue.innerHTML = `
    <section class="accueil">
      <div class="accueil__intro apparait">
        <p class="surtitre">Carnet d'archives</p>
        <h1>Austin-Healey 100</h1>
        <p class="chapo">Une BN1 sortie de Longbridge en février 1954, qui a toujours vécu en Suisse. Ses ${nbOk.toLocaleString("fr-CH")} pièces, partie par partie.</p>
      </div>
      <div class="planche apparait" style="--i:2" data-ref="VUE GÉNÉRALE">
        <div class="planche__zone" style="aspect-ratio: 1889 / 833">
          <img src="img/voiture.png" alt="Illustration de l'Austin-Healey 100">
          ${zones.map((z, i) => `<a class="pastille pastille--pulse" href="#/zone/${z.id}" style="left:${z.x}%;top:${z.y}%;--i:${i}" aria-label="${echap(z.nom)}"><span>${z.n}</span><span class="pastille__bulle">${echap(z.nom)}</span></a>`).join("")}
        </div>
      </div>
      <nav class="grille-zones" aria-label="Parties de la voiture">
        ${zones.map((z) => {
          const ss = sections.filter((s) => s.zone === z.id);
          const b = bilan(ss.flatMap((s) => s.pieces), etats);
          return `<a class="carte-zone apparait" style="--i:${z.n + 2}" href="#/zone/${z.id}">
            <span class="num">${z.n}</span>
            <span class="carte-zone__texte">${echap(z.nom)}<small>${ss.length} section${ss.length > 1 ? "s" : ""} · ${b.renseignees ? `${b.pct} % renseigné` : `${ss.reduce((t, s) => t + s.pieces.length, 0)} pièces`}</small>${b.renseignees ? barre(b, { fine: true }) : ""}</span>
          </a>`;
        }).join("")}
      </nav>
      ${db && db.estConnecte() ? `<section class="identite apparait" style="--i:12" aria-labelledby="titre-identite">
        <div class="identite__tete">
          <p class="surtitre">Fiche d'usine</p>
          <h2 id="titre-identite">Telle qu'elle est sortie de Longbridge</h2>
          <p class="chapo">Ce que l'usine a noté à sa naissance, d'après sa fiche de Longbridge.</p>
        </div>
        <dl class="identite__grille">
          ${IDENTITE.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}
        </dl>
      </section>` : ""}
    </section>`;
}

const IDENTITE = [
  ["Châssis", "<span class=\"mono\">BN1-L/152152</span>"],
  ["Moteur", "<span class=\"mono\">1B/205972</span>"],
  ["Caisse", "<span class=\"mono\">1972</span>"],
  ["Fabrication", "18 février 1954"],
  ["Version", "Conduite à gauche, export"],
  ["Livrée à", "Erwin Lutz AG, Zurich"],
  ["Couleurs d'origine", "<span class=\"teinte\" style=\"--t:#151515\"></span>Carrosserie noire · <span class=\"teinte\" style=\"--t:#8E1F1A\"></span>intérieur rouge · capote noire"],
  ["Équipements d'usine", "Circuit 12 V, roues à rayons 1B 8033 et pneus 5.90 × 15, pare-brise Lancegaye, compteur Smiths en miles/h, chauffage, carburateurs SU H4"],
  ["Pont arrière", "Rapport 8/33 (couple conique)"],
  ["Autres numéros", "Allumeur 3H2312 · dynamo C45PV5 · démarreur M418G"]
];

/* ---------- Niveau 2 : une zone ---------- */

function vueZone(id) {
  const z = zones.find((x) => x.id === id);
  if (!z) return vueAccueil();
  const ss = sections.filter((s) => s.zone === id);
  vue.innerHTML = `
    ${ariane([{ nom: "La voiture", href: "#/" }, { nom: z.nom }])}
    <section class="section">
      <p class="surtitre apparait">Zone ${z.n}</p>
      <h2 class="apparait" style="--i:1">${echap(z.nom)}</h2>
      <div class="grille-sous">
        ${ss.map((s, i) => {
          const pl = s.planches[0];
          const renseignees = s.pieces.filter((p) => etats[p.id]?.etat).length;
          return `<a class="carte-section apparait" style="--i:${i + 2}" href="#/section/${s.id}">
            ${pl ? `<span class="carte-section__img"><img src="${planches[pl].image}" alt="" loading="lazy"></span>`
                 : s.schemas[0] ? `<span class="carte-section__img"><img src="img/pages/${String(s.schemas[0]).padStart(3, "0")}.jpg" alt="" loading="lazy"></span>` : `<span class="carte-section__img carte-section__img--vide mono">PARTS LIST</span>`}
            <span class="carte-section__texte">
              <span class="mono">${s.planches.length ? `${s.planches.length} vue${s.planches.length > 1 ? "s" : ""} éclatée${s.planches.length > 1 ? "s" : ""}` : "Liste des pièces"}</span>
              <strong>${echap(s.nom)}</strong>
              <span class="carte-section__desc">${echap(s.desc)}</span>
              <em>${s.pieces.length} pièces${renseignees ? ` · ${renseignees} renseignée${renseignees > 1 ? "s" : ""}` : ""}</em>
            </span>
          </a>`;
        }).join("")}
      </div>
    </section>`;
}

/* ---------- Section : liste des pièces ---------- */

let recherche = "";

let tri = "ordre";
const TRIS = [["ordre", "Ordre du Parts List"], ["repere", "Repère"], ["nom", "Désignation (A → Z)"], ["ref", "Référence"], ["etat", "État"], ["date", "Dernière intervention"]];
const ORDRE_ETATS = ["Manquante", "À vérifier", "Restaurée", "Remplacée", "D'origine"];
const cleRepere = (p) => { const m = (p.plate || "").match(/^([A-Z]+)(\d+)/); return m ? [m[1], Number(m[2])] : ["~", 0]; };
function trier(liste) {
  const l = [...liste];
  const sur = (f) => l.sort((a, b) => f(a, b) || a.desc.localeCompare(b.desc, "fr"));
  if (tri === "repere") sur((a, b) => { const [x, i] = cleRepere(a), [y, j] = cleRepere(b); return x.localeCompare(y) || i - j; });
  else if (tri === "nom") sur(() => 0);
  else if (tri === "ref") sur((a, b) => a.ref.localeCompare(b.ref, "fr", { numeric: true }));
  else if (tri === "etat") sur((a, b) => { const r = (p) => { const e = etats[p.id]?.etat; return e ? ORDRE_ETATS.indexOf(e) : 99; }; return r(a) - r(b); });
  else if (tri === "date") sur((a, b) => (etats[b.id]?.date || etats[b.id]?.majLe || "").localeCompare(etats[a.id]?.date || etats[a.id]?.majLe || ""));
  return l;
}

function lignesPieces(s) {
  const q = recherche.trim().toLowerCase();
  const filtres = s.pieces.filter((p) => (!masquerBN2 || !p.hors) &&
    (!q || p.desc.toLowerCase().includes(q) || p.ref.toLowerCase().replace(/\s/g, "").includes(q.replace(/\s/g, "")) || (p.plate || "").toLowerCase() === q));
  const visibles = tri === "ordre" ? filtres : trier(filtres);
  let groupe = null, html = "";
  visibles.forEach((p) => {
    if (tri === "ordre" && p.groupe && p.groupe !== groupe) {
      groupe = p.groupe;
      html += `<div class="groupe mono"><span>${echap(groupe)}</span>${modeSelection ? `<button class="lien-discret" data-groupe="${encodeURIComponent(groupe)}">Tout le groupe</button>` : ""}</div>`;
    }
    const e = etats[p.id];
    html += `<button class="ligne-piece ${modeSelection ? "ligne-piece--choix" : ""}" data-id="${p.id}" ${modeSelection ? `aria-pressed="${selection.has(p.id)}"` : ""}>
      <span class="mono">${modeSelection ? `<span class="coche" aria-hidden="true"></span>` : ""}${p.plate ? echap(p.plate) : ""}</span>
      <span>${echap(p.desc)}${badge(p)}${e?.etat ? `<span class="etat-pastille" title="${echap(e.etat)}"></span>` : ""}</span>
      <span class="mono qte">${echap(p.qte || "")}</span>
      <span class="mono">${echap(p.ref)}</span>
    </button>`;
  });
  return { html: html || `<p class="info">Aucune pièce ne correspond.</p>`, n: visibles.length, visibles };
}

function vueSection(id) {
  vue.classList.toggle("sans-anim", modeSelection);
  const s = section(id);
  if (!s) return vueAccueil();
  const z = zones.find((x) => x.id === s.zone);
  const { html, n } = lignesPieces(s);
  vue.innerHTML = `
    ${ariane([{ nom: "La voiture", href: "#/" }, { nom: z.nom, href: `#/zone/${z.id}` }, { nom: s.nom }])}
    <section class="section">
      <p class="surtitre apparait">${s.pieces.length} pièces</p>
      <h2 class="apparait" style="--i:1">${echap(s.nom)}</h2>
      <p class="chapo apparait" style="--i:2">${echap(s.desc)}</p>
      ${s.anecdote ? `<aside class="anecdote apparait" style="--i:2"><p class="surtitre">Le saviez-vous ?</p><p>${echap(s.anecdote)}</p></aside>` : ""}

      ${(s.planches.length || s.schemas.length) ? `
        <div class="bande-planches apparait" style="--i:3">
          ${s.planches.map((c) => `
            <a class="vignette ${s.pieces.some((p) => lettres(p.plate) === c && !p.hors) ? "" : "vignette--hors"}" href="#/planche/${c}">
              <img src="${planches[c].image}" alt="" loading="lazy">
              <span><span class="mono">Planche ${c} · ${((n) => n ? `${n} pièce${n > 1 ? "s" : ""}` : "Autre série")(s.pieces.filter((p) => !p.hors && lettres(p.plate) === c).length)}</span><b>${echap(planches[c].titre || "Vue éclatée")}</b></span>
            </a>`).join("")}
          ${s.schemas.map((p) => `
            <button class="vignette" data-page="${p}">
              <img src="img/pages/${String(p).padStart(3, "0")}.jpg" alt="" loading="lazy">
              <span><span class="mono">Page ${p}</span><b>Schéma d'origine</b></span>
            </button>`).join("")}
        </div>` : ""}

      <div class="outils apparait" style="--i:4">
        <label class="champ-recherche">
          <span class="sr">Rechercher une pièce</span>
          <input type="search" id="recherche" placeholder="Rechercher : nom, référence (1B 6208) ou repère (E4)" value="${echap(recherche)}">
        </label>
        <label class="tri"><span class="sr">Trier par</span><select id="tri">${TRIS.map(([k, v]) => `<option value="${k}" ${k === tri ? "selected" : ""}>Trier : ${v}</option>`).join("")}</select></label>
        <label class="bascule"><input type="checkbox" id="bn2" ${masquerBN2 ? "checked" : ""}> Seulement les pièces de cette voiture</label>
        <button class="bouton" id="btn-selection" aria-pressed="${modeSelection}">${modeSelection ? "Terminer la sélection" : "Sélectionner plusieurs"}</button>
      </div>
      <p class="compteur mono" id="compteur">${n} pièce${n > 1 ? "s" : ""}</p>

      <div class="liste-pieces liste-pieces--section" id="liste">
        <div class="entete-liste mono"><span>Repère</span><span>Désignation</span><span>Qté</span><span>Réf. Austin</span></div>
        ${html}
      </div>

      <p class="info apparait">Lecture automatique du Parts List (publication 1050). En cas de doute, la page d'origine fait foi :
        ${s.pages.map((p) => `<button class="lien-page" data-page="${p}">p. ${p}</button>`).join(" ")}</p>
    </section>
    <dialog class="fenetre fenetre--fiche" id="fenetre-fiche"></dialog>
    <dialog class="fenetre fenetre--page" id="fenetre-page"></dialog>
    <dialog class="fenetre" id="fenetre-lot"></dialog>
    <div class="barre-action" id="barre" ${modeSelection ? "" : "hidden"}></div>`;

  let visibles = lignesPieces(s).visibles;
  const majListe = () => {
    const r = lignesPieces(s);
    const liste = vue.querySelector("#liste");
    liste.innerHTML = `<div class="entete-liste mono"><span>Repère</span><span>Désignation</span><span>Qté</span><span>Réf. Austin</span></div>${r.html}`;
    vue.querySelector("#compteur").textContent = `${r.n} pièce${r.n > 1 ? "s" : ""}`;
    visibles = r.visibles;
    lierLignes(); majBarre();
  };
  const lierLignes = () => {
    vue.querySelectorAll(".ligne-piece").forEach((b) => b.onclick = () => {
      if (!modeSelection) return ouvrirFiche(s.pieces.find((p) => p.id === b.dataset.id), majListe);
      basculer(b.dataset.id); b.setAttribute("aria-pressed", selection.has(b.dataset.id)); majBarre();
    });
    vue.querySelectorAll("[data-groupe]").forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      const g = decodeURIComponent(b.dataset.groupe);
      const ids = visibles.filter((p) => p.groupe === g).map((p) => p.id);
      const tous = ids.every((id) => selection.has(id));
      ids.forEach((id) => tous ? selection.delete(id) : selection.add(id));
      majListe();
    });
  };
  const majBarre = () => barreSelection({
    tout: () => { visibles.forEach((p) => selection.add(p.id)); majListe(); },
    vider: () => { selection.clear(); majListe(); },
    terminer: () => { modeSelection = false; selection.clear(); vueSection(id); },
    apres: () => { modeSelection = false; selection.clear(); vueSection(id); }
  });
  vue.querySelector("#btn-selection").onclick = () => { modeSelection = !modeSelection; selection.clear(); vueSection(id); };
  vue.querySelector("#recherche").oninput = (e) => { recherche = e.target.value; majListe(); };
  vue.querySelector("#bn2").onchange = (e) => { masquerBN2 = e.target.checked; majListe(); };
  vue.querySelector("#tri").onchange = (e) => { tri = e.target.value; majListe(); };
  vue.querySelectorAll("[data-page]").forEach((b) => b.onclick = () => ouvrirPage(Number(b.dataset.page)));
  lierLignes(); majBarre();
}

/* ---------- Sélection multiple ---------- */

const basculer = (id) => selection.has(id) ? selection.delete(id) : selection.add(id);

function barreSelection({ tout, vider, terminer, apres }) {
  const barre = document.getElementById("barre");
  if (!barre) return;
  barre.hidden = !modeSelection;
  if (!modeSelection) return;
  const n = selection.size;
  const connecte = db && db.estConnecte();
  barre.innerHTML = `
    <div class="barre-action__ligne">
      <span class="barre-action__compte"><b>${n}</b> pièce${n > 1 ? "s" : ""} sélectionnée${n > 1 ? "s" : ""}</span>
      <span class="barre-action__boutons">
        ${tout ? `<button class="bouton bouton--petit" data-a="tout">Tout</button>` : ""}
        <button class="bouton bouton--petit" data-a="vider" ${n ? "" : "disabled"}>Vider</button>
        <button class="bouton bouton--petit bouton--plein" data-a="modifier" ${n && connecte ? "" : "disabled"}>${connecte ? "Modifier" : "Connexion requise"}</button>
        <button class="bouton bouton--petit" data-a="terminer" aria-label="Terminer la sélection">✕</button>
      </span>
    </div>`;
  barre.querySelectorAll("[data-a]").forEach((b) => b.onclick = () => ({ tout, vider, terminer, modifier: () => ouvrirLot(apres) })[b.dataset.a]());
}

function ouvrirLot(apres) {
  const f = document.getElementById("fenetre-lot");
  const ids = [...selection];
  f.innerHTML = `
    <form class="formulaire" id="form-lot">
      <h3>Modifier ${ids.length} pièce${ids.length > 1 ? "s" : ""}</h3>
      <p class="info">La même modification sera ajoutée à l'historique de chaque pièce sélectionnée.</p>
      <label>État
        <select name="etat">${ETATS.map((e) => `<option>${echap(e)}</option>`).join("")}</select>
      </label>
      <label>Date de l'intervention <input type="date" name="date"></label>
      <label>Note <textarea name="note" rows="3" placeholder="Ex. : restauration complète du train avant, garage…"></textarea></label>
      <div class="actions">
        <button class="bouton" type="button" id="annuler-lot">Annuler</button>
        <button class="bouton bouton--plein" type="submit">Appliquer à ${ids.length} pièce${ids.length > 1 ? "s" : ""}</button>
      </div>
    </form>`;
  f.showModal();
  f.querySelector("#annuler-lot").onclick = () => f.close();
  const form = f.querySelector("#form-lot");
  form.onsubmit = async (e) => {
    e.preventDefault();
    const bouton = form.querySelector("[type=submit]");
    bouton.disabled = true; bouton.textContent = "Enregistrement…";
    const fd = new FormData(form);
    const valeurs = { etat: fd.get("etat"), date: fd.get("date") || "", note: (fd.get("note") || "").trim() };
    try {
      const entree = await db.enregistrerPlusieurs(ids, valeurs);
      ids.forEach((id) => { const d = etats[id] || {}; etats[id] = { ...d, ...valeurs, historique: [...(d.historique || []), entree] }; });
      f.close();
      toast(`${ids.length} fiche${ids.length > 1 ? "s" : ""} mise${ids.length > 1 ? "s" : ""} à jour`);
      apres();
    } catch (err) {
      alert(db.messageErreur(err));
      bouton.disabled = false; bouton.textContent = "Réessayer";
    }
  };
}

function ouvrirPage(p) {
  const f = document.getElementById("fenetre-page");
  f.innerHTML = `
    <div class="fenetre__barre"><span class="mono">Parts List · page ${p}</span><button class="bouton" id="fermer-page">Fermer</button></div>
    <div class="fenetre__defile"><img src="img/pages/${String(p).padStart(3, "0")}.jpg" alt="Page ${p} du Parts List"></div>`;
  f.showModal();
  f.querySelector("#fermer-page").onclick = () => f.close();
  f.onclick = (e) => { if (e.target === f) f.close(); };
}

function ouvrirFiche(p, apres) {
  const f = document.getElementById("fenetre-fiche");
  f.innerHTML = `<article class="fiche fiche--dialogue" id="fiche"></article>`;
  f.showModal();
  remplirFiche(f.querySelector("#fiche"), p, { fermer: () => f.close(), apres });
  f.onclick = (e) => { if (e.target === f) f.close(); };
}

/* ---------- Fiche d'une pièce (état, note, historique) ---------- */

function remplirFiche(el, p, opts = {}) {
  if (!el || !p) return;
  const d = etats[p.id] || {};
  const hist = [...(d.historique || [])].sort((a, b) => b.quand.localeCompare(a.quand));
  const editable = db && db.estConnecte();
  el.dataset.id = p.id;
  el.innerHTML = `
    <div class="fiche__tete">
      <p class="surtitre" style="margin:0">${p.plate ? `Repère ${echap(p.plate)} · ` : ""}Parts List p. ${p.page}</p>
      ${opts.fermer ? `<button class="bouton bouton--petit" data-fermer>Fermer</button>` : ""}
    </div>
    <h3>${echap(p.desc)}</h3>
    ${p.hors ? `<p class="info info--alerte">Ne correspond pas à cette voiture : ${echap(p.hors === "BN2" ? "pièce de la BN2" : p.hors === "Autre série" ? "montée sur " + (p.plage || "une autre série") : p.hors.toLowerCase())}.</p>` : p.plage ? `<p class="info">Montée sur ${echap(p.plage)} : concerne bien cette voiture.</p>` : ""}
    <div class="cases">
      <div class="case"><small>Réf. Austin</small><b>${echap(p.ref)}</b></div>
      <div class="case"><small>Par voiture</small><b>${echap(p.qte || "—")}</b></div>
      <div class="case"><small>État actuel</small><b>${echap(d.etat || "Non renseigné")}</b></div>
      <div class="case"><small>Dernière intervention</small><b>${echap(dateFr(d.date) || "—")}</b></div>
    </div>
    ${d.note ? `<p><b>Note :</b> ${echap(d.note)}</p>` : ""}
    ${editable ? `
      <form class="formulaire" data-form>
        <strong>Mettre à jour</strong>
        <label>État
          <select name="etat">${ETATS.map((e) => `<option ${e === (d.etat || "À vérifier") ? "selected" : ""}>${echap(e)}</option>`).join("")}</select>
        </label>
        <label>Date de l'intervention <input name="date" value="${echap(d.date || "")}" placeholder="1989, 1989-09 ou 1989-09-11" pattern="\\d{4}(-\\d{2}(-\\d{2})?)?"></label>
        <label>Note <textarea name="note" rows="3" placeholder="Ex. : pièce changée, fournisseur, garage…">${echap(d.note || "")}</textarea></label>
        <button class="bouton bouton--plein" type="submit">Enregistrer la modification</button>
      </form>` : `<p class="info">${db ? "Connexion nécessaire pour modifier cette fiche." : "Mode lecture : la connexion n'est pas disponible."}</p>`}
    <div class="historique">
      <strong>Historique</strong>
      ${hist.length ? hist.map((h) => `
        <div class="entree">
          <div class="mono">${echap(quandFr(h.quand))}${h.par ? " · " + echap(prenom(h.par)) : ""}${h.groupe > 1 ? ` · modification groupée (${h.groupe} pièces)` : ""}</div>
          <div>État : ${echap(h.etat)}${h.date ? " · intervention le " + echap(dateFr(h.date)) : ""}${h.note ? " · " + echap(h.note) : ""}</div>
          ${editable ? `<div class="entree__actions"><button class="lien-discret entree__retirer" data-modifier="${echap(h.quand)}">Modifier</button><button class="lien-discret entree__retirer" data-retirer="${echap(h.quand)}">Retirer</button></div>` : ""}${h.modifieLe ? `<div class="mono entree__modif">Modifiée le ${echap(quandFr(h.modifieLe))}${h.modifiePar ? " par " + echap(prenom(h.modifiePar)) : ""}</div>` : ""}
        </div>`).join("") : `<p>Aucune modification pour l'instant.</p>`}
      ${editable && hist.length > 1 ? `<button class="lien-discret entree__retirer" data-effacer>Effacer toute la fiche</button>` : ""}
    </div>`;

  const fermer = el.querySelector("[data-fermer]");
  if (fermer) fermer.onclick = opts.fermer;
  const retirer = async (quands, quoi) => {
    if (!(await confirmerSuppression(quoi, { verbe: "Retirer" }))) return;
    try {
      const r = await db.retirerEntrees(p.id, quands);
      if (!r) return;
      if (r.apres) etats[p.id] = r.apres; else delete etats[p.id];
      remplirFiche(el, p, opts); if (opts.apres) opts.apres();
      toast(r.apres ? "Modification retirée" : "Fiche effacée", { annuler: async () => {
        await db.remettrePiece(p.id, r.avant); etats[p.id] = r.avant;
        toast("Fiche rétablie"); remplirFiche(el, p, opts); if (opts.apres) opts.apres();
      } });
    } catch (err) { alert(db.messageErreur(err)); }
  };
  el.querySelectorAll("[data-retirer]").forEach((b) => b.onclick = () => {
    const h = hist.find((x) => x.quand === b.dataset.retirer);
    retirer(new Set([b.dataset.retirer]), `la modification « ${h.etat}${h.date ? ", " + dateFr(h.date) : ""} »`);
  });
  el.querySelectorAll("[data-modifier]").forEach((b) => b.onclick = async () => {
    const h = hist.find((x) => x.quand === b.dataset.modifier);
    // les autres pièces de la même modification groupée
    const groupe = Object.keys(etats).filter((id) => (etats[id].historique || []).some((x) => x.quand === h.quand));
    const v = await fenetreModifier("Modifier cette entrée", [
      { name: "etat", label: "État", type: "select", options: ETATS, value: h.etat },
      { name: "date", label: "Date de l'intervention", value: h.date || "", placeholder: "1989, 1989-09 ou 1989-09-11", pattern: "\\d{4}(-\\d{2}(-\\d{2})?)?" },
      { name: "note", label: "Note", type: "textarea", value: h.note || "" },
      ...(groupe.length > 1 ? [{ name: "toutes", label: `Appliquer aux ${groupe.length} pièces de cette modification groupée`, type: "checkbox", value: true }] : [])
    ]);
    if (!v) return;
    const ids = v.toutes ? groupe : [p.id];
    const valeurs = { etat: v.etat, date: v.date, note: v.note };
    const avants = [];
    try {
      for (const id of ids) {
        const r = await db.modifierEntree(id, h.quand, valeurs);
        if (r) { avants.push([id, r.avant]); etats[id] = r.apres; }
      }
      remplirFiche(el, p, opts); if (opts.apres) opts.apres();
      toast(ids.length > 1 ? `Entrée modifiée sur ${ids.length} pièces` : "Entrée modifiée", { annuler: async () => {
        for (const [id, avant] of avants) { await db.remettrePiece(id, avant); etats[id] = avant; }
        toast("Modification annulée"); remplirFiche(el, p, opts); if (opts.apres) opts.apres();
      } });
    } catch (err) { alert(db.messageErreur(err)); }
  });
  const effacer = el.querySelector("[data-effacer]");
  if (effacer) effacer.onclick = () => retirer(new Set(hist.map((h) => h.quand)), "toutes les modifications de cette pièce");
  const form = el.querySelector("[data-form]");
  if (form) form.onsubmit = async (e) => {
    e.preventDefault();
    const bouton = form.querySelector("button");
    bouton.disabled = true; bouton.textContent = "Enregistrement…";
    const fd = new FormData(form);
    const valeurs = { etat: fd.get("etat"), date: fd.get("date") || "", note: (fd.get("note") || "").trim() };
    try {
      const entree = await db.enregistrerPiece(p.id, valeurs);
      etats[p.id] = { ...d, ...valeurs, historique: [...(d.historique || []), entree] };
      toast("Fiche enregistrée");
      remplirFiche(el, p, opts);
      if (opts.apres) opts.apres();
    } catch (err) {
      alert(db.messageErreur(err));
      bouton.disabled = false; bouton.textContent = "Enregistrer la modification";
    }
  };
}

/* ---------- Planche : vue éclatée interactive ---------- */

function vuePlanche(code, n) {
  vue.classList.toggle("sans-anim", modeSelection);
  const pl = planches[code];
  if (!pl) return vueAccueil();
  const s = section(pl.section);
  const z = zones.find((x) => x.id === s.zone);
  const pieces = s.pieces.filter((p) => lettres(p.plate) === code).sort((a, b) => numero(a.plate) - numero(b.plate));
  const nums = [...new Set(pl.reperes.map((r) => r.n))];
  const choisi = Number(n) || (pieces[0] ? numero(pieces[0].plate) : nums[0]);
  const duNumero = pieces.filter((p) => numero(p.plate) === choisi).sort((a, b) => !!a.hors - !!b.hors);
  const sel = duNumero[0];

  vue.innerHTML = `
    ${ariane([{ nom: "La voiture", href: "#/" }, { nom: z.nom, href: `#/zone/${z.id}` }, { nom: s.nom, href: `#/section/${s.id}` }, { nom: pl.titre || `Planche ${code}` }])}
    <section class="section">
      <p class="surtitre apparait">${echap(s.nom)} · Planche ${code} · Parts List p. ${pl.page}</p>
      <h2 class="apparait" style="--i:1">${echap(pl.titre || s.nom)}</h2>
      ${pl.anecdote ? `<aside class="anecdote apparait" style="--i:2"><p class="surtitre">L'histoire de cette pièce</p><p>${echap(pl.anecdote)}</p></aside>` : ""}
      ${pieces.length && pieces.every((p) => p.hors) ? `<p class="info info--alerte apparait" style="--i:2">Cette planche concerne une autre série (${echap(pieces.find((p) => p.plage)?.plage || pieces[0].hors)}) : ses pièces ne correspondent pas au châssis 152152.</p>` : ""}
      <div class="outils outils--planche apparait" style="--i:2">
        <p class="chapo" style="margin:0">${modeSelection ? "Chaque numéro touché rejoint la sélection." : "Chaque numéro du schéma ouvre la fiche de sa pièce."}</p>
        <button class="bouton" id="btn-selection" aria-pressed="${modeSelection}">${modeSelection ? "Terminer la sélection" : "Sélectionner plusieurs"}</button>
      </div>
      <div class="planche apparait" style="--i:3;margin-top:24px" data-ref="PLANCHE ${code}">
        <div class="planche__zone" style="aspect-ratio:${pl.ratio}">
          <img src="${pl.image}" alt="Vue éclatée, planche ${code}">
          ${pl.reperes.map((r) => {
            const a = pieces.find((p) => numero(p.plate) === r.n && !p.hors) || pieces.find((p) => numero(p.plate) === r.n);
            const pris = modeSelection ? pieces.some((p) => numero(p.plate) === r.n && selection.has(p.id)) : r.n === choisi;
            return `<button class="anneau ${a ? "" : "anneau--vide"} ${a && a.hors ? "anneau--hors" : ""} ${modeSelection ? "anneau--choix" : ""}" data-n="${r.n}" style="left:${r.x}%;top:${r.y}%" aria-label="Repère ${code}${r.n}${a ? " : " + echap(a.desc) : ""}" aria-pressed="${pris}"></button>`;
          }).join("")}
        </div>
      </div>
      <div class="detail">
        <div class="liste-pieces">
          ${pieces.map((p) => `
            <button class="ligne-piece ligne-piece--planche ${modeSelection ? "ligne-piece--choix" : ""}" data-n="${numero(p.plate)}" data-id="${p.id}" aria-pressed="${modeSelection ? selection.has(p.id) : sel && p.id === sel.id}">
              <span class="mono">${modeSelection ? `<span class="coche" aria-hidden="true"></span>` : ""}${echap(p.plate)}</span>
              <span>${echap(p.desc)}${badge(p)}${etats[p.id]?.etat ? `<span class="etat-pastille"></span>` : ""}</span>
              <span class="mono">${echap(p.ref)}</span>
            </button>`).join("") || `<p class="info">Les pièces de cette planche n'ont pas pu être lues automatiquement.</p>`}
        </div>
        <div class="colonne-fiche">
          ${duNumero.length > 1 ? `<div class="variantes" role="group" aria-label="Variantes du repère">${duNumero.map((p, i) => `<button class="filtre" data-var="${p.id}" aria-pressed="${i === 0}">${echap(p.ref)}${p.hors ? " · " + echap(p.hors) : ""}</button>`).join("")}</div>` : ""}
          <article class="fiche" id="fiche">${sel ? "" : `<p class="info">Aucune pièce lue pour le repère ${code}${choisi}. Consultez la page d'origine.</p>`}</article>
        </div>
      </div>
      <p class="info">Lecture automatique du Parts List : en cas de doute, la page d'origine fait foi.
        <button class="lien-page" data-page="${pl.page}">Planche p. ${pl.page}</button>
        ${[...new Set(pieces.map((p) => p.page))].map((p) => `<button class="lien-page" data-page="${p}">Liste p. ${p}</button>`).join(" ")}</p>
    </section>
    <dialog class="fenetre fenetre--page" id="fenetre-page"></dialog>
    <dialog class="fenetre" id="fenetre-lot"></dialog>
    <div class="barre-action" id="barre" hidden></div>`;

  const majBarre = () => barreSelection({
    tout: () => { pieces.filter((p) => !p.hors).forEach((p) => selection.add(p.id)); vuePlanche(code, choisi); },
    vider: () => { selection.clear(); vuePlanche(code, choisi); },
    terminer: () => { modeSelection = false; selection.clear(); vuePlanche(code, choisi); },
    apres: () => { modeSelection = false; selection.clear(); vuePlanche(code, choisi); }
  });
  vue.querySelector("#btn-selection").onclick = () => { modeSelection = !modeSelection; selection.clear(); vuePlanche(code, choisi); };
  if (modeSelection) {
    // Un numéro du schéma = toutes ses variantes BN1 (les BN2 se choisissent dans la liste)
    vue.querySelectorAll(".anneau").forEach((b) => b.onclick = () => {
      const ids = pieces.filter((p) => numero(p.plate) === Number(b.dataset.n) && !p.hors).map((p) => p.id);
      if (!ids.length) return;
      const tous = ids.every((id) => selection.has(id));
      ids.forEach((id) => tous ? selection.delete(id) : selection.add(id));
      vuePlanche(code, choisi);
    });
    vue.querySelectorAll(".ligne-piece--planche").forEach((b) => b.onclick = () => { basculer(b.dataset.id); vuePlanche(code, choisi); });
    vue.querySelectorAll("[data-page]").forEach((b) => b.onclick = () => ouvrirPage(Number(b.dataset.page)));
    majBarre();
    return;
  }

  const aller = (num, scroll) => {
    history.replaceState(null, "", `#/planche/${code}/${num}`);
    vuePlanche(code, num);
    if (scroll) document.getElementById("fiche")?.scrollIntoView({ behavior: mouvementReduit() ? "auto" : "smooth", block: "start" });
  };
  vue.querySelectorAll(".anneau").forEach((b) => b.onclick = () => aller(b.dataset.n, true));
  vue.querySelectorAll(".ligne-piece--planche").forEach((b) => b.onclick = () => aller(b.dataset.n, window.innerWidth < 760));
  vue.querySelectorAll("[data-page]").forEach((b) => b.onclick = () => ouvrirPage(Number(b.dataset.page)));
  vue.querySelectorAll("[data-var]").forEach((b) => b.onclick = () => {
    vue.querySelectorAll("[data-var]").forEach((x) => x.setAttribute("aria-pressed", x === b));
    remplirFiche(document.getElementById("fiche"), pieces.find((p) => p.id === b.dataset.var));
  });
  if (sel) remplirFiche(document.getElementById("fiche"), sel, { apres: () => vuePlanche(code, choisi) });
}

/* ---------- Routeur ---------- */

function majNav(type) {
  const actif = { carnet: "atelier", atelier: "atelier", chronologie: "chronologie", archives: "archives", trophees: "trophees", souvenirs: "souvenirs" }[type] || "explorer";
  document.querySelectorAll(".nav a").forEach((a) => a.toggleAttribute("aria-current", a.dataset.nav === actif));
}

async function rendre() {
  const [, type, id, no] = (location.hash || "#/").split("/");
  majNav(type);
  if (["", undefined, "zone", "section", "planche", "atelier", "carnet"].includes(type)) await chargerEtats();
  if (type === "zone") vueZone(id);
  else if (type === "section") vueSection(id);
  else if (type === "planche") vuePlanche(id, no);
  else if (type === "chronologie") await vueChronologie(vue, { db });
  else if (type === "archives") await vueArchives(vue, { db });
  else if (type === "trophees") await vueTrophees(vue, { db });
  else if (type === "souvenirs") await vueSouvenirs(vue, { db });
  else if (type === "carnet") await vueCarnet(vue, { db, sections, zones, etats });
  else if (type === "atelier") vueAtelier(vue, { sections, zones, etats, connecte: db && db.estConnecte(), db, rafraichir: () => vueAtelier(vue, { sections, zones, etats, connecte: db && db.estConnecte(), db, rafraichir: null }) });
  else vueAccueil();
}

let derniereSection = null;
function router() {
  const [, type, id] = (location.hash || "#/").split("/");
  modeSelection = false; selection.clear(); vue.classList.remove("sans-anim");
  if (type === "section" && id !== derniereSection) recherche = "";
  if (type === "section") derniereSection = id;
  const changer = async () => { await rendre(); window.scrollTo(0, 0); };
  if (document.startViewTransition && !mouvementReduit()) document.startViewTransition(changer);
  else changer();
}

async function demarrer() {
  [zones, { sections }, planches] = await Promise.all([chargerJSON("data/zones.json"), chargerJSON("data/catalogue.json"), chargerJSON("data/planches.json")]);
  try {
    db = await import("./db.js?v=202612261848");
    db.surConnexion((u) => {
      afficherCompte(u);
      const [, type] = (location.hash || "").split("/");
      if (["", "planche", "chronologie", "archives", "trophees", "souvenirs", "carnet", "atelier"].includes(type)) rendre();
    });
  } catch (e) {
    console.warn("Firebase indisponible, mode lecture.", e);
    db = null;
  }
  window.addEventListener("hashchange", router);
  router();
}

demarrer();
