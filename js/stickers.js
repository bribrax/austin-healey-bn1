// Mur des rallyes : un autocollant par événement (rallye, concours, sortie de club…).
import { echap, dateFr, toast, confirmerSuppression } from "./util.js?v=202612261842";
import { compresser } from "./archives.js?v=202612261842";
import { zoneDepot } from "./depot.js?v=202612261842";

export const TYPES = ["Rallye", "Concours d'élégance", "Course de côte", "Sortie de club", "Salon", "Autre"];
const FORMES = { plaque: "Plaque de rallye", rond: "Badge rond", ecusson: "Écusson" };
const PALETTES = [
  { nom: "Cognac", fond: "#9C4F26", texte: "#F6F1E7", accent: "#E2C47E" },
  { nom: "Bleu Healey", fond: "#1F3A5F", texte: "#F6F1E7", accent: "#E2C47E" },
  { nom: "Vert anglais", fond: "#1F4A33", texte: "#F6F1E7", accent: "#D8C48A" },
  { nom: "Rouge course", fond: "#A8231F", texte: "#FFFFFF", accent: "#F2D27A" },
  { nom: "Crème", fond: "#EDE5D5", texte: "#1E1C1A", accent: "#9C4F26" },
  { nom: "Noir et jaune", fond: "#1E1C1A", texte: "#F2C230", accent: "#F2C230" }
];

// Petit hachage stable pour l'inclinaison et le décalage de chaque autocollant
const hache = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const coupe = (txt, max) => {
  const mots = String(txt).toUpperCase().split(/\s+/); const lignes = [""];
  mots.forEach((m) => { if ((lignes.at(-1) + " " + m).trim().length > max && lignes.at(-1)) lignes.push(m); else lignes[lignes.length - 1] = (lignes.at(-1) + " " + m).trim(); });
  return lignes.slice(0, 2);
};

export function dessin(st, uid) {
  const p = PALETTES[st.palette] || PALETTES[0];
  const annee = (st.date || "").slice(0, 4);
  const type = (st.type || "").toUpperCase();
  if (st.photo) return `<img class="sticker__photo" src="${st.photo}" alt="">`;
  if (st.forme === "rond") {
    const l = coupe(st.nom, 12);
    return `<svg viewBox="0 0 200 200" aria-hidden="true">
      <defs><path id="arc-${uid}" d="M 30 100 A 70 70 0 0 1 170 100"/></defs>
      <circle cx="100" cy="100" r="96" fill="#fff"/><circle cx="100" cy="100" r="90" fill="${p.fond}"/>
      <circle cx="100" cy="100" r="78" fill="none" stroke="${p.accent}" stroke-width="2"/>
      <text font-family="IBM Plex Mono, monospace" font-size="${type.length > 14 ? 10 : 13}" letter-spacing="${type.length > 14 ? 1 : 3}" fill="${p.accent}"><textPath href="#arc-${uid}" startOffset="50%" text-anchor="middle">${echap(type)}</textPath></text>
      ${l.map((t, i) => `<text x="100" y="${(l.length === 1 ? 108 : 98) + i * 22}" text-anchor="middle" font-family="DM Serif Display, Georgia, serif" font-size="${t.length > 9 ? 17 : 21}" fill="${p.texte}">${echap(t)}</text>`).join("")}
      <text x="100" y="${l.length === 1 ? 140 : 150}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="15" font-weight="600" fill="${p.accent}">${echap(annee)}</text>
    </svg>`;
  }
  if (st.forme === "ecusson") {
    const l = coupe(st.nom, 11);
    return `<svg viewBox="0 0 180 210" aria-hidden="true">
      <path d="M90 4 L172 26 V96 C172 150 134 186 90 206 C46 186 8 150 8 96 V26 Z" fill="#fff"/>
      <path d="M90 12 L164 32 V96 C164 145 130 177 90 196 C50 177 16 145 16 96 V32 Z" fill="${p.fond}"/>
      <path d="M90 22 L154 39 V96 C154 139 124 167 90 184 C56 167 26 139 26 96 V39 Z" fill="none" stroke="${p.accent}" stroke-width="2"/>
      <text x="90" y="62" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="${type.length > 11 ? 9 : 11}" letter-spacing="${type.length > 11 ? 0.5 : 2}" fill="${p.accent}">${echap(type.slice(0, 20))}</text>
      ${l.map((t, i) => `<text x="90" y="${96 + i * 22}" text-anchor="middle" font-family="DM Serif Display, Georgia, serif" font-size="${t.length > 9 ? 16 : 20}" fill="${p.texte}">${echap(t)}</text>`).join("")}
      <text x="90" y="${l.length === 1 ? 136 : 150}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="15" font-weight="600" fill="${p.accent}">${echap(annee)}</text>
    </svg>`;
  }
  const l = coupe(st.nom, 16);
  return `<svg viewBox="0 0 260 140" aria-hidden="true">
    <rect x="2" y="2" width="256" height="136" rx="16" fill="#fff"/>
    <rect x="8" y="8" width="244" height="124" rx="12" fill="${p.fond}"/>
    <rect x="16" y="16" width="228" height="108" rx="8" fill="none" stroke="${p.accent}" stroke-width="2"/>
    <text x="130" y="38" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" letter-spacing="3" fill="${p.accent}">${echap(type)}</text>
    ${l.map((t, i) => `<text x="130" y="${(l.length === 1 ? 80 : 70) + i * 24}" text-anchor="middle" font-family="DM Serif Display, Georgia, serif" font-size="${t.length > 13 ? 19 : 24}" fill="${p.texte}">${echap(t)}</text>`).join("")}
    <text x="130" y="114" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="600" fill="${p.accent}">${echap([annee, st.lieu].filter(Boolean).join(" · ").slice(0, 28))}</text>
  </svg>`;
}

export function murHTML(stickers, connecte) {
  const tries = [...stickers].sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  return `
    <section class="section section--mur">
      <p class="surtitre apparait">Rallyes et sorties</p>
      <h2 class="apparait" style="--i:1">Le mur des autocollants</h2>
      <p class="chapo apparait" style="--i:2">Chaque rallye, concours ou sortie de club laisse son autocollant.</p>
      <div class="mur apparait" style="--i:3">
        ${tries.map((st, i) => {
          const h = hache(st.id || i);
          return `<button class="sticker sticker--${st.photo ? "photo" : st.forme || "plaque"}" data-sticker="${st.id}"
            style="--r:${(h % 15) - 7}deg;--dy:${(h >> 4) % 18 - 9}px;--d:${i * 90}ms" aria-label="${echap(st.nom)}${st.date ? ", " + echap(dateFr(st.date)) : ""}">${dessin(st, i)}</button>`;
        }).join("")}
        ${connecte ? `<button class="sticker-ajout" id="btn-sticker"><span aria-hidden="true">+</span>Coller un autocollant</button>` : ""}
        ${!tries.length && !connecte ? `<p class="mur__vide">Aucun autocollant pour l'instant.</p>` : ""}
      </div>
    </section>
    <dialog class="fenetre" id="fenetre-sticker"></dialog>`;
}

export function lierMur(vue, { db, stickers, recharger }) {
  const f = vue.querySelector("#fenetre-sticker");
  vue.querySelectorAll("[data-sticker]").forEach((b) => b.onclick = () => {
    const st = stickers.find((x) => x.id === b.dataset.sticker);
    f.innerHTML = `
      <div class="formulaire">
        <div class="sticker-grand sticker--${st.photo ? "photo" : st.forme || "plaque"}">${dessin(st, "g")}</div>
        <p class="surtitre" style="margin:0">${echap(st.type || "")}</p>
        <h3>${echap(st.nom)}</h3>
        <p class="mono">${echap([dateFr(st.date), st.lieu].filter(Boolean).join(" · "))}</p>
        ${st.description ? `<p>${echap(st.description)}</p>` : ""}
        <div class="actions">
          ${db && db.estConnecte() ? `<button class="bouton" id="suppr-sticker">Décoller</button>` : ""}
          <button class="bouton bouton--plein" id="fermer-sticker">Fermer</button>
        </div>
      </div>`;
    f.showModal();
    f.querySelector("#fermer-sticker").onclick = () => f.close();
    const s = f.querySelector("#suppr-sticker");
    if (s) s.onclick = async () => {
      if (!(await confirmerSuppression(`l'autocollant « ${st.nom} »`, { verbe: "Décoller" }))) return;
      try {
        await db.supprimer("stickers", st.id); f.close(); recharger();
        toast(`« ${st.nom} » a été décollé`, { annuler: async () => {
          await db.restaurer("stickers", st); toast("Autocollant recollé"); recharger();
        } });
      }
      catch (e) { alert(db.messageErreur(e)); }
    };
  });
  f.onclick = (e) => { if (e.target === f) f.close(); };

  const ajout = vue.querySelector("#btn-sticker");
  if (!ajout) return;
  ajout.onclick = () => {
    let photo = null;
    f.innerHTML = `
      <form class="formulaire" id="form-sticker">
        <h3>Nouvel autocollant</h3>
        <div class="sticker-apercu" id="apercu-sticker"></div>
        <label>Nom de l'événement <input name="nom" required maxlength="40" placeholder="Ex. : Rallye du Léman"></label>
        <div class="deux-col">
          <label>Date <input name="date" placeholder="1987, 1987-06 ou 1987-06-14" pattern="\\d{4}(-\\d{2}(-\\d{2})?)?"></label>
          <label>Lieu <input name="lieu" maxlength="30" placeholder="Ex. : Genève"></label>
        </div>
        <div class="deux-col">
          <label>Type <select name="type">${TYPES.map((t) => `<option>${echap(t)}</option>`).join("")}</select></label>
          <label>Forme <select name="forme">${Object.entries(FORMES).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label>
        </div>
        <fieldset class="palettes"><legend>Couleurs</legend>
          ${PALETTES.map((p, i) => `<label class="palette" title="${p.nom}"><input type="radio" name="palette" value="${i}" ${i ? "" : "checked"}><span style="background:${p.fond};box-shadow:inset 0 0 0 4px ${p.accent}"></span><span class="sr">${p.nom}</span></label>`).join("")}
        </fieldset>
        <label>Ou une photo du vrai autocollant (facultatif) <input type="file" name="fichier" accept="image/*"></label>
        <label>Souvenir <textarea name="description" rows="2" maxlength="400" placeholder="Classement, anecdote, équipage…"></textarea></label>
        <div class="actions">
          <button class="bouton" type="button" id="annuler-sticker">Annuler</button>
          <button class="bouton bouton--plein" type="submit">Coller sur le mur</button>
        </div>
      </form>`;
    f.showModal();
    const form = f.querySelector("#form-sticker");
    const apercu = f.querySelector("#apercu-sticker");
    const valeurs = () => { const d = new FormData(form); return { nom: (d.get("nom") || "Votre rallye").trim() || "Votre rallye", date: (d.get("date") || "").trim(), lieu: (d.get("lieu") || "").trim(), type: d.get("type"), forme: d.get("forme"), palette: Number(d.get("palette")), description: (d.get("description") || "").trim(), photo }; };
    const maj = () => { const v = valeurs(); apercu.className = `sticker-apercu sticker--${v.photo ? "photo" : v.forme}`; apercu.innerHTML = dessin(v, "apercu"); };
    form.oninput = maj; maj();
    zoneDepot(form.fichier, "Glissez la photo ici ou cliquez pour choisir");
    form.fichier.onchange = async () => {
      const fi = form.fichier.files[0];
      if (!fi) { photo = null; return maj(); }
      try { photo = await compresser(fi, 700, 0.8); maj(); } catch (e) { alert(e.message); }
    };
    f.querySelector("#annuler-sticker").onclick = () => f.close();
    form.onsubmit = async (e) => {
      e.preventDefault();
      const bouton = form.querySelector("[type=submit]"); bouton.disabled = true;
      const v = valeurs(); if (!v.photo) delete v.photo;
      try { await db.ajouter("stickers", v); f.close(); toast("Autocollant collé"); recharger(); }
      catch (err) { alert(db.messageErreur(err)); bouton.disabled = false; }
    };
  };
}
