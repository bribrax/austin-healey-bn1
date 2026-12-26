// Salle des trophées : une bibliothèque en bois, des coupes qui se colorent quand on les gagne.
import { echap, mouvementReduit, dateFr } from "./util.js?v=202612261848";
import { TROPHEES_DEPUIS } from "./config.js?v=202612261848";
import { murHTML, lierMur } from "./stickers.js?v=202612261848";

export const TROPHEES = [
  // étagère 1 : la mécanique
  { id: "cle", nom: "Premier coup de clé", but: "Renseigner une première pièce", metal: "bronze", mesure: "pieces", cible: 1 },
  { id: "mecano", nom: "Mécano", but: "Renseigner 10 pièces", metal: "argent", mesure: "pieces", cible: 10 },
  { id: "atelier", nom: "Chef d'atelier", but: "Renseigner 50 pièces", metal: "or", mesure: "pieces", cible: 50 },
  // étagère 2 : les archives
  { id: "doc1", nom: "Premier document", but: "Ajouter un document aux archives", metal: "bronze", mesure: "archives", cible: 1 },
  { id: "archiviste", nom: "Archiviste", but: "Ajouter 10 documents", metal: "argent", mesure: "archives", cible: 10 },
  { id: "conservateur", nom: "Conservateur", but: "Ajouter 30 documents", metal: "or", mesure: "archives", cible: 30 },
  // étagère 3 : l'histoire et les planches
  { id: "historien", nom: "Historien", but: "Ajouter 5 événements à la chronologie", metal: "argent", mesure: "chrono", cible: 5 },
  { id: "embrayage", nom: "Embrayage complet", but: "Renseigner les 12 pièces de la planche AD", metal: "cognac", mesure: "plancheAD", cible: 12 },
  { id: "biographe", nom: "Biographe", but: "Ajouter 15 événements à la chronologie", metal: "or", mesure: "chrono", cible: 15 },
  // étagère 4 : la route
  { id: "rallye", nom: "Premier rallye", but: "Coller un premier autocollant", metal: "bronze", mesure: "stickers", cible: 1 },
  { id: "routes", nom: "Habitué des routes", but: "Coller 5 autocollants", metal: "argent", mesure: "stickers", cible: 5 },
  { id: "carnet", nom: "Carnet d'atelier", but: "Noter 10 interventions au journal", metal: "or", mesure: "journal", cible: 10 }
];

const coupe = (metal) => `
  <svg class="coupe" viewBox="0 0 120 150" role="img" aria-hidden="true">
    <path d="M30 18 H90 V42 C90 70 76 86 60 88 C44 86 30 70 30 42 Z" fill="url(#m-${metal})"/>
    <path d="M30 26 C14 26 10 38 12 46 C15 58 26 64 34 62" fill="none" stroke="url(#m-${metal})" stroke-width="6" stroke-linecap="round"/>
    <path d="M90 26 C106 26 110 38 108 46 C105 58 94 64 86 62" fill="none" stroke="url(#m-${metal})" stroke-width="6" stroke-linecap="round"/>
    <path d="M40 24 C40 50 46 70 56 80" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="4" stroke-linecap="round"/>
    <rect x="54" y="88" width="12" height="20" fill="url(#m-${metal})"/>
    <path d="M40 108 H80 L86 122 H34 Z" fill="url(#m-${metal})"/>
    <rect x="28" y="122" width="64" height="16" rx="2" fill="#3D2616"/>
    <rect x="44" y="126" width="32" height="8" rx="1" fill="#C9A55C"/>
  </svg>`;

const DEFS = `
  <svg width="0" height="0" style="position:absolute" aria-hidden="true">
    <defs>
      <linearGradient id="m-or" x1="0" x2="1"><stop offset="0" stop-color="#8A6A1F"/><stop offset=".45" stop-color="#F2D27A"/><stop offset=".7" stop-color="#C99A2E"/><stop offset="1" stop-color="#7A5A16"/></linearGradient>
      <linearGradient id="m-argent" x1="0" x2="1"><stop offset="0" stop-color="#7C7E80"/><stop offset=".45" stop-color="#F1F2F2"/><stop offset=".7" stop-color="#B9BBBD"/><stop offset="1" stop-color="#6C6E70"/></linearGradient>
      <linearGradient id="m-bronze" x1="0" x2="1"><stop offset="0" stop-color="#6B3A1C"/><stop offset=".45" stop-color="#E0A472"/><stop offset=".7" stop-color="#A8673A"/><stop offset="1" stop-color="#5C3116"/></linearGradient>
      <linearGradient id="m-cognac" x1="0" x2="1"><stop offset="0" stop-color="#5A2A12"/><stop offset=".45" stop-color="#D88A55"/><stop offset=".7" stop-color="#9C4F26"/><stop offset="1" stop-color="#4E230E"/></linearGradient>
    </defs>
  </svg>`;

export async function mesures(db) {
  const m = { pieces: 0, plancheAD: 0, archives: 0, chrono: 0, stickers: 0, journal: 0, listeStickers: [] };
  if (!db) return m;
  const sur = async (nom) => { try { return await db.lister(nom); } catch { return []; } };
  const [pieces, archives, chrono, stickers] = await Promise.all([sur("pieces"), sur("archives"), sur("chronologie"), sur("stickers")]);
  m.listeStickers = stickers;
  // seul ce qui est ajouté depuis le jour du cadeau compte pour les trophées
  const recent = (quand) => (quand || "") >= TROPHEES_DEPUIS;
  m.stickers = stickers.filter((x) => recent(x.ajouteLe)).length;
  m.journal = new Set(pieces.flatMap((p) => (p.historique || []).map((h) => h.quand)).filter(recent)).size;
  const renseignees = pieces.filter((p) => p.etat && (p.historique || []).some((h) => recent(h.quand)));
  m.pieces = renseignees.length;
  m.plancheAD = renseignees.filter((p) => p.id.startsWith("AD-")).length;
  m.archives = archives.filter((x) => recent(x.ajouteLe)).length;
  m.chrono = chrono.filter((x) => recent(x.ajouteLe)).length;
  return m;
}

export async function vueTrophees(vue, { db }) {
  // Vitrine et mur des autocollants : réservés aux personnes connectées, comme les archives
  if (!db || !db.estConnecte()) {
    vue.innerHTML = `
      <section class="section">
        <p class="surtitre apparait">Trophées</p>
        <h2 class="apparait" style="--i:1">La vitrine du carnet</h2>
        <div class="prive apparait" style="--i:2">
          <span class="prive__icone" aria-hidden="true">🔒</span>
          <p><b>Les trophées sont privés.</b> La vitrine et le mur des autocollants ne s'ouvrent qu'après connexion, avec le bouton en haut de la page.</p>
        </div>
      </section>`;
    return;
  }
  const m = await mesures(db);
  const liste = TROPHEES.map((t) => ({ ...t, val: Math.min(m[t.mesure], t.cible), gagne: m[t.mesure] >= t.cible }));
  const gagnes = liste.filter((t) => t.gagne).length;
  const etageres = [liste.slice(0, 3), liste.slice(3, 6), liste.slice(6, 9), liste.slice(9, 12)];
  const livres = ["#9C4F26", "#5A3820", "#EDE5D5", "#1E1C1A", "#7A6A55"];

  vue.innerHTML = `
    ${DEFS}
    ${murHTML(m.listeStickers, db && db.estConnecte())}
    <section class="section">
      <p class="surtitre apparait">Trophées</p>
      <h2 class="apparait" style="--i:1">La vitrine du carnet</h2>
      <p class="chapo apparait" style="--i:2">${gagnes} trophée${gagnes > 1 ? "s" : ""} sur ${liste.length}. Les coupes s'allument une à une, au fil de ce qui rejoint le carnet.</p>

      <div class="bibliotheque apparait" style="--i:3">
        ${etageres.map((rang, r) => `
          <div class="etagere">
            <div class="etagere__contenu">
              ${rang.map((t, i) => `
                <figure class="trophee ${t.gagne ? "trophee--gagne" : ""}" data-gagne="${t.gagne}" tabindex="0"
                  aria-label="${echap(t.nom)} : ${t.gagne ? "gagné" : `${t.val} sur ${t.cible}`}. ${echap(t.but)}">
                  ${coupe(t.metal)}
                  <figcaption>
                    <span class="plaque">${echap(t.nom)}</span>
                    <span class="trophee__but">${echap(t.but)}</span>
                    <span class="jauge"><span style="width:${Math.round((t.val / t.cible) * 100)}%"></span></span>
                    <span class="mono trophee__compte">${t.gagne ? "Obtenu" : `${t.val} / ${t.cible}`}</span>
                  </figcaption>
                </figure>
                ${i < rang.length - 1 ? `<div class="serre-livres" aria-hidden="true">${[0, 1, 2].map((k) => `<span style="background:${livres[(r * 3 + i + k) % livres.length]};height:${58 + ((r + i + k) * 13) % 34}px"></span>`).join("")}</div>` : ""}
              `).join("")}
            </div>
            <div class="etagere__planche" aria-hidden="true"></div>
          </div>`).join("")}
      </div>
    </section>`;

  lierMur(vue, { db, stickers: m.listeStickers, recharger: () => vueTrophees(vue, { db }) });

  // Les coupes gagnées démarrent grises puis se colorent, une par une
  const gagnees = [...vue.querySelectorAll(".trophee--gagne")];
  if (!mouvementReduit()) {
    gagnees.forEach((el) => el.classList.remove("trophee--gagne"));
    gagnees.forEach((el, i) => setTimeout(() => el.classList.add("trophee--gagne", "trophee--revele"), 500 + i * 350));
  }
}
