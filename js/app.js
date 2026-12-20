// Navigation à 3 niveaux : voiture → zone → planche.
// Routes : #/  ·  #/zone/<id>  ·  #/planche/<id>[/<no>]

import { echap, dateFr, quandFr, mouvementReduit, toast } from "./util.js";
import { vueChronologie } from "./chrono.js";
import { vueArchives } from "./archives.js";
import { vueTrophees } from "./trophees.js";

const vue = document.getElementById("vue");
const compte = document.getElementById("compte");

let db = null;          // module Firebase, chargé à part pour que le site marche même hors ligne
let zones = [];
const planches = {};
const cachePieces = {}; // "AD-1" -> données Firestore

const ETATS = ["À vérifier", "D'origine", "Restaurée", "Remplacée", "Manquante"];

async function chargerJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + " : " + r.status);
  return r.json();
}

async function planche(id) {
  if (!planches[id]) planches[id] = await chargerJSON(`data/planches/${id}.json`);
  return planches[id];
}

/* ---------- Compte ---------- */

function afficherCompte(u) {
  if (!db) { compte.innerHTML = ""; return; }
  if (!u) {
    compte.innerHTML = `<button class="bouton" id="btn-connexion">Se connecter avec Google</button>`;
    document.getElementById("btn-connexion").onclick = () => db.connecter().catch((e) => alert("Connexion impossible : " + e.message));
  } else {
    compte.innerHTML = `<span>${echap(u.displayName || u.email)}</span><button class="bouton" id="btn-deco">Se déconnecter</button>`;
    document.getElementById("btn-deco").onclick = () => db.deconnecter();
  }
}

/* ---------- Niveau 1 : la voiture ---------- */

function vueAccueil() {
  vue.innerHTML = `
    <section class="accueil">
      <div class="accueil__intro apparait">
        <p class="surtitre">Carnet d'archives</p>
        <h1>Austin-Healey 100</h1>
        <p class="chapo">Série BN1, châssis L152 152, conduite à gauche. Choisissez une partie de la voiture pour descendre jusqu'aux pièces.</p>
      </div>
      <div class="planche apparait" style="--i:2" data-ref="VUE GÉNÉRALE">
        <div class="planche__zone" style="aspect-ratio: 1889 / 833">
          <img src="img/voiture.png" alt="Illustration de l'Austin-Healey 100">
          ${zones.map((z, i) => `<a class="pastille pastille--pulse" href="#/zone/${z.id}" style="left:${z.x}%;top:${z.y}%;--i:${i}" aria-label="${echap(z.nom)}"><span>${z.n}</span><span class="pastille__bulle">${echap(z.nom)}</span></a>`).join("")}
        </div>
      </div>
      <nav class="grille-zones" aria-label="Parties de la voiture">
        ${zones.map((z) => `
          <a class="carte-zone apparait" style="--i:${z.n + 2}" href="#/zone/${z.id}">
            <span class="num">${z.n}</span>
            <span>${echap(z.nom)}<small>${z.sous.length} sous-sections</small></span>
          </a>`).join("")}
      </nav>
    </section>`;
}

/* ---------- Niveau 2 : une zone ---------- */

function ariane(items) {
  return `<nav class="ariane" aria-label="Fil d'Ariane">${items.map((it, i) => {
    const sep = i ? `<span class="sep" aria-hidden="true">›</span>` : "";
    return sep + (it.href ? `<a href="${it.href}">${echap(it.nom)}</a>` : `<span aria-current="page">${echap(it.nom)}</span>`);
  }).join("")}</nav>`;
}

function vueZone(id) {
  const z = zones.find((x) => x.id === id);
  if (!z) return vueAccueil();
  vue.innerHTML = `
    ${ariane([{ nom: "La voiture", href: "#/" }, { nom: z.nom }])}
    <section class="section">
      <p class="surtitre apparait">Zone ${z.n}</p>
      <h2 class="apparait" style="--i:1">${echap(z.nom)}</h2>
      <p class="chapo apparait" style="--i:2">${echap(z.desc)}</p>
      <div class="grille-sous">
        ${z.sous.map((s, i) => s.id ? `
          <a class="carte-sous carte-sous--ok apparait" style="--i:${i + 3}" href="#/planche/${s.id}">
            <span class="mono">${echap(s.planche)}</span><strong>${echap(s.nom)}</strong><em>Ouvrir la vue éclatée →</em>
          </a>` : `
          <div class="carte-sous carte-sous--bientot apparait" style="--i:${i + 3}">
            <span class="mono">${echap(s.planche)}</span><strong>${echap(s.nom)}</strong><em>À venir</em>
          </div>`).join("")}
      </div>
    </section>`;
}

/* ---------- Niveau 3 : une planche ---------- */

async function vuePlanche(id, noChoisi) {
  let p;
  try { p = await planche(id); } catch { return vueAccueil(); }
  const z = zones.find((x) => x.id === p.zone);
  const sel = p.pieces.find((x) => x.no === Number(noChoisi)) || p.pieces[0];

  vue.innerHTML = `
    ${ariane([{ nom: "La voiture", href: "#/" }, { nom: z ? z.nom : "Zone", href: z ? `#/zone/${z.id}` : "#/" }, { nom: `${p.titre} · planche ${p.id}` }])}
    <section class="section">
      <p class="surtitre">Planche ${p.id}</p>
      <h2>${echap(p.titre)}</h2>
      <p class="chapo">Références valables pour ${echap(p.gamme)}. Touchez un numéro pour ouvrir la fiche de la pièce.</p>
      <div class="planche" data-ref="${echap("PLANCHE " + p.id)}" style="margin-top:24px">
        <div class="planche__zone" style="aspect-ratio:${p.ratio}">
          <img src="${p.image}" alt="Vue éclatée : ${echap(p.titre)}, planche ${p.id}">
          ${p.pieces.map((x) => `<button class="anneau" data-no="${x.no}" style="left:${x.x}%;top:${x.y}%" aria-label="Pièce ${p.id}${x.no} : ${echap(x.nom)}" aria-pressed="${x.no === sel.no}"></button>`).join("")}
        </div>
      </div>
      <div class="detail">
        <div class="liste-pieces">
          ${p.pieces.map((x) => `
            <button class="ligne-piece" data-no="${x.no}" aria-pressed="${x.no === sel.no}">
              <span class="mono">${p.id}${x.no}</span>
              <span>${echap(x.nom)}${cachePieces[`${p.id}-${x.no}`] ? `<span class="etat-pastille" title="Renseignée"></span>` : ""}</span>
              <span class="mono">${echap(x.ref)}</span>
            </button>`).join("")}
        </div>
        <article class="fiche" id="fiche"></article>
      </div>
      <p class="info" style="margin-top:24px">Source : ${echap(p.source)}.</p>
    </section>`;

  vue.querySelectorAll("[data-no]").forEach((b) => {
    b.onclick = async () => {
      const depuisListe = b.classList.contains("ligne-piece");
      history.replaceState(null, "", `#/planche/${p.id}/${b.dataset.no}`);
      await vuePlanche(p.id, b.dataset.no);
      // Sur téléphone, la fiche est sous la liste : on y descend
      if (window.innerWidth < 760 || !depuisListe) document.getElementById("fiche")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    };
  });

  remplirFiche(p, sel);
  chargerEtats(p);
}

async function chargerEtats(p) {
  if (!db) return;
  const manquants = p.pieces.filter((x) => !(`${p.id}-${x.no}` in cachePieces));
  if (!manquants.length) return;
  await Promise.all(manquants.map(async (x) => {
    try { cachePieces[`${p.id}-${x.no}`] = await db.lirePiece(`${p.id}-${x.no}`); } catch { cachePieces[`${p.id}-${x.no}`] = null; }
  }));
  // Ajoute les points "renseignée" dans la liste sans tout redessiner
  p.pieces.forEach((x) => {
    const ligne = vue.querySelector(`.ligne-piece[data-no="${x.no}"] span:nth-child(2)`);
    if (ligne && cachePieces[`${p.id}-${x.no}`] && !ligne.querySelector(".etat-pastille")) ligne.insertAdjacentHTML("beforeend", `<span class="etat-pastille" title="Renseignée"></span>`);
  });
  const fiche = document.getElementById("fiche");
  if (fiche) remplirFiche(p, p.pieces.find((x) => x.no === Number(fiche.dataset.no)));
}

function remplirFiche(p, x) {
  const fiche = document.getElementById("fiche");
  if (!fiche || !x) return;
  const cle = `${p.id}-${x.no}`;
  const d = cachePieces[cle] || {};
  const hist = [...(d.historique || [])].sort((a, b) => b.quand.localeCompare(a.quand));
  const editable = db && db.estConnecte();
  fiche.dataset.no = x.no;

  fiche.innerHTML = `
    <p class="surtitre" style="margin:0">${p.id}${x.no} · Planche ${p.id}</p>
    <h3>${echap(x.nom)}</h3>
    <p>${echap(x.desc)}</p>
    <div class="cases">
      <div class="case"><small>Réf. Austin</small><b>${echap(x.ref)}</b></div>
      <div class="case"><small>Par voiture</small><b>${echap(x.qte)}</b></div>
      <div class="case"><small>État actuel</small><b>${echap(d.etat || "Non renseigné")}</b></div>
      <div class="case"><small>Dernière intervention</small><b>${echap(dateFr(d.date) || "—")}</b></div>
    </div>
    ${d.note ? `<p><b>Note :</b> ${echap(d.note)}</p>` : ""}
    ${editable ? `
      <form class="formulaire" id="form-piece">
        <strong>Mettre à jour</strong>
        <label>État
          <select name="etat">${ETATS.map((e) => `<option ${e === (d.etat || "À vérifier") ? "selected" : ""}>${echap(e)}</option>`).join("")}</select>
        </label>
        <label>Date de l'intervention <input type="date" name="date" value="${echap(d.date || "")}"></label>
        <label>Note <textarea name="note" rows="3" placeholder="Ex. : disque changé, garnitures neuves, garage…">${echap(d.note || "")}</textarea></label>
        <button class="bouton bouton--plein" type="submit">Enregistrer la modification</button>
      </form>` : `<p class="info">${db ? "Connectez-vous pour modifier cette fiche." : "Mode lecture : la connexion n'est pas disponible."}</p>`}
    <div class="historique">
      <strong>Historique</strong>
      ${hist.length ? hist.map((h) => `
        <div class="entree">
          <div class="mono">${echap(quandFr(h.quand))}${h.par ? " · " + echap(h.par) : ""}</div>
          <div>État : ${echap(h.etat)}${h.date ? " · intervention le " + echap(dateFr(h.date)) : ""}${h.note ? " · " + echap(h.note) : ""}</div>
        </div>`).join("") : `<p>Aucune modification pour l'instant.</p>`}
    </div>`;

  const form = document.getElementById("form-piece");
  if (form) form.onsubmit = async (e) => {
    e.preventDefault();
    const bouton = form.querySelector("button");
    bouton.disabled = true; bouton.textContent = "Enregistrement…";
    const f = new FormData(form);
    const valeurs = { etat: f.get("etat"), date: f.get("date") || "", note: (f.get("note") || "").trim() };
    try {
      const entree = await db.enregistrerPiece(cle, valeurs);
      cachePieces[cle] = { ...d, ...valeurs, historique: [...(d.historique || []), entree] };
      remplirFiche(p, x);
      toast("Fiche enregistrée");
      const ligne = vue.querySelector(`.ligne-piece[data-no="${x.no}"] span:nth-child(2)`);
      if (ligne && !ligne.querySelector(".etat-pastille")) ligne.insertAdjacentHTML("beforeend", `<span class="etat-pastille" title="Renseignée"></span>`);
    } catch (err) {
      alert(db.messageErreur(err));
      bouton.disabled = false; bouton.textContent = "Enregistrer la modification";
    }
  };
}

/* ---------- Routeur ---------- */

function majNav(type) {
  const actif = { "": "explorer", zone: "explorer", planche: "explorer", chronologie: "chronologie", archives: "archives", trophees: "trophees" }[type || ""];
  document.querySelectorAll(".nav a").forEach((a) => a.toggleAttribute("aria-current", a.dataset.nav === actif));
}

async function rendre() {
  const [, type, id, no] = (location.hash || "#/").split("/");
  majNav(type);
  if (type === "zone") vueZone(id);
  else if (type === "planche") await vuePlanche(id, no);
  else if (type === "chronologie") await vueChronologie(vue, { db });
  else if (type === "archives") await vueArchives(vue, { db });
  else if (type === "trophees") await vueTrophees(vue, { db });
  else vueAccueil();
}

function router() {
  const changer = async () => { await rendre(); window.scrollTo(0, 0); };
  if (document.startViewTransition && !mouvementReduit()) document.startViewTransition(changer);
  else changer();
}

async function demarrer() {
  zones = await chargerJSON("data/zones.json");
  try {
    db = await import("./db.js");
    db.surConnexion((u) => {
      afficherCompte(u);
      const [, type, id] = (location.hash || "").split("/");
      const fiche = document.getElementById("fiche");
      if (fiche && type === "planche" && planches[id]) remplirFiche(planches[id], planches[id].pieces.find((x) => x.no === Number(fiche.dataset.no)));
      else if (["chronologie", "archives", "trophees"].includes(type)) rendre();
    });
  } catch (e) {
    console.warn("Firebase indisponible, mode lecture.", e);
    db = null;
  }
  window.addEventListener("hashchange", router);
  router();
}

demarrer();
