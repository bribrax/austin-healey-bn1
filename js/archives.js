// Archives : photos et PDF, rangés dans Firestore (pas besoin de Firebase Storage ni du forfait Blaze).
// Les photos sont compressées dans le navigateur ; les PDF sont découpés en morceaux (voir db.js).
import { echap, dateFr, toast, confirmerSuppression, prenom, fenetreModifier } from "./util.js?v=202612261848";
import { zoneDepot, deposer } from "./depot.js?v=202612261848";
import { ouvrirImport } from "./import.js?v=202612261848";

export const TYPES = ["Historique", "Entretien", "Souvenir", "Administratif", "Presse"];
const PDF_MAX = 15 * 1024 * 1024;

// Réduit une photo (ou un canvas) à `max` px et la convertit en JPEG (~150 à 400 Ko)
export function compresser(source, max = 1400, qualite = 0.72) {
  return new Promise((ok, ko) => {
    const finir = (img, w, h) => {
      const r = Math.min(1, max / Math.max(w, h));
      const c = document.createElement("canvas");
      c.width = Math.round(w * r); c.height = Math.round(h * r);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      let q = qualite, url = c.toDataURL("image/jpeg", q);
      while (url.length > 900000 && q > 0.35) { q -= 0.1; url = c.toDataURL("image/jpeg", q); }
      url.length > 900000 ? ko(new Error("Image trop lourde, essayez une photo plus petite.")) : ok(url);
    };
    if (source instanceof HTMLCanvasElement) return finir(source, source.width, source.height);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(img.src); finir(img, img.width, img.height); };
    img.onerror = () => ko(new Error("Fichier illisible."));
    img.src = URL.createObjectURL(source);
  });
}

// pdf.js est livré avec le site (js/vendor), chargé seulement quand un PDF apparaît
let pdfjs = null;
async function chargerPdfjs() {
  if (!pdfjs) {
    pdfjs = await import("./vendor/pdf.min.mjs?v=202612261848");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdf.worker.min.mjs", import.meta.url).href;
  }
  return pdfjs;
}

// Miniature de la première page + nombre de pages
async function lirePdf(fichier) {
  const lib = await chargerPdfjs();
  const pdf = await lib.getDocument({ data: await fichier.arrayBuffer() }).promise;
  const page = await pdf.getPage(1);
  const vp = page.getViewport({ scale: 1 });
  const echelle = 900 / Math.max(vp.width, vp.height);
  const v = page.getViewport({ scale: echelle });
  const c = document.createElement("canvas");
  c.width = v.width; c.height = v.height;
  const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: ctx, viewport: v }).promise;
  return { miniature: await compresser(c, 900, 0.75), pages: pdf.numPages };
}

const enBase64 = (fichier) => new Promise((ok, ko) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(",")[1]);
  r.onerror = () => ko(new Error("Lecture du fichier impossible."));
  r.readAsDataURL(fichier);
});

const enBlob = (b64, mime) => {
  const bin = atob(b64); const a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: mime });
};

const taille = (o) => o > 1e6 ? (o / 1e6).toFixed(1).replace(".", ",") + " Mo" : Math.round(o / 1e3) + " Ko";

let filtre = "Tous";

export async function vueArchives(vue, { db }) {
  // Les archives sont privées : visibles seulement une fois connecté
  if (!db || !db.estConnecte()) {
    vue.innerHTML = `
      <section class="section">
        <p class="surtitre apparait">Archives</p>
        <h2 class="apparait" style="--i:1">Tous les papiers, au même endroit</h2>
        <div class="prive apparait" style="--i:2">
          <span class="prive__icone" aria-hidden="true">🔒</span>
          <p><b>Les archives sont privées.</b> Permis, courriers et factures ne s'ouvrent qu'après connexion, avec le bouton en haut de la page.</p>
        </div>
      </section>`;
    return;
  }
  let docs = [];
  if (db) { try { docs = await db.lister("archives"); } catch { /* lecture impossible */ } }
  docs.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const connecte = db && db.estConnecte();
  const visibles = filtre === "Tous" ? docs : docs.filter((d) => d.type === filtre);

  vue.innerHTML = `
    <section class="section" id="zone-archives">
      <p class="surtitre apparait">Archives</p>
      <h2 class="apparait" style="--i:1">Tous les papiers, au même endroit</h2>
      <p class="chapo apparait" style="--i:2">Factures, photos d'époque, lettres et recherches : toute son histoire de papier, réunie ici.</p>

      <div class="filtres apparait" style="--i:3" role="group" aria-label="Filtrer par type">
        ${["Tous", ...TYPES].map((t) => `<button class="filtre" aria-pressed="${t === filtre}" data-filtre="${t}">${t}${t !== "Tous" ? ` <span class="mono">${docs.filter((d) => d.type === t).length}</span>` : ""}</button>`).join("")}
      </div>

      <div class="grille-archives">
        ${connecte ? `<button class="carte-ajout apparait" style="--i:4" id="btn-ajout"><span aria-hidden="true">+</span>Ajouter un document<small>photo ou PDF</small></button>
        <label class="carte-ajout carte-ajout--lot apparait" style="--i:4"><input type="file" accept=".zip,application/zip" id="champ-lot" hidden><span aria-hidden="true">⇪</span>Importer un lot<small>fichier .zip préparé</small></label>` : ""}
        ${visibles.map((d, i) => `
          <button class="carte-archive apparait" style="--i:${i + 5}" data-ouvrir="${d.id}">
            <span class="carte-archive__img">
              <img src="${d.image}" alt="" loading="lazy">
              ${d.fichier ? `<span class="pastille-pdf mono">PDF · ${d.fichier.pages || "?"} p.</span>` : ""}
            </span>
            <span class="carte-archive__texte">
              <strong>${echap(d.titre)}</strong>
              <span class="mono">${echap(dateFr(d.date) || "Date inconnue")}</span>
              <span class="etiquette etiquette--${echap((d.type || "").toLowerCase())}">${echap(d.type)}</span>
            </span>
          </button>`).join("")}
      </div>
      ${!visibles.length ? `<p class="info apparait" style="--i:5">${docs.length ? "Aucun document de ce type." : connecte ? "Le carnet est vide : commencez par le History Book." : "Aucun document pour l'instant."}</p>` : ""}
      <div class="voile-depot" id="voile-depot" hidden><span>Déposez le fichier pour l'ajouter aux archives</span></div>
    </section>

    <dialog class="fenetre" id="fenetre-ajout">
      <form class="formulaire" id="form-archive">
        <h3>Nouveau document</h3>
        <label>Photo, scan ou PDF <input type="file" name="fichier" accept="image/*,application/pdf" required></label>
        <img id="apercu" class="apercu" alt="" hidden>
        <p class="info" id="info-fichier" hidden></p>
        <label>Titre <input name="titre" required maxlength="80" placeholder="Ex. : facture de restauration"></label>
        <div class="deux-col">
          <label>Date du document <input name="date" placeholder="1954, 1954-06 ou 1954-06-12" pattern="\\d{4}(-\\d{2}(-\\d{2})?)?"></label>
          <label>Type <select name="type">${TYPES.map((t) => `<option>${t}</option>`).join("")}</select></label>
        </div>
        <label>Description <textarea name="description" rows="3" maxlength="800"></textarea></label>
        <div class="progression" id="progression" hidden><span></span></div>
        <div class="actions">
          <button class="bouton" type="button" id="btn-annuler">Annuler</button>
          <button class="bouton bouton--plein" type="submit" id="btn-envoyer">Ajouter aux archives</button>
        </div>
      </form>
    </dialog>

    <dialog class="fenetre fenetre--large" id="fenetre-doc"></dialog>`;

  vue.querySelectorAll("[data-filtre]").forEach((b) => b.onclick = () => { filtre = b.dataset.filtre; vueArchives(vue, { db }); });

  /* ---------- Visionneuse ---------- */
  const fenDoc = vue.querySelector("#fenetre-doc");
  let urlPdf = null;
  fenDoc.addEventListener("close", () => { if (urlPdf) { URL.revokeObjectURL(urlPdf); urlPdf = null; } });
  vue.querySelectorAll("[data-ouvrir]").forEach((b) => b.onclick = () => {
    const d = docs.find((x) => x.id === b.dataset.ouvrir);
    const pdf = d.fichier;
    fenDoc.innerHTML = `
      <div class="fenetre__media">
        <img src="${d.image}" alt="${echap(d.titre)}" class="fenetre__image">
      </div>
      <div class="fenetre__texte">
        <span class="etiquette etiquette--${echap((d.type || "").toLowerCase())}">${echap(d.type)}</span>
        <h3>${echap(d.titre)}</h3>
        <p class="mono">${echap(dateFr(d.date) || "Date inconnue")} · ajouté par ${echap(prenom(d.par) || "—")}</p>
        ${pdf ? `<p class="mono">${echap(pdf.nom || "document.pdf")} · ${pdf.pages || "?"} page${pdf.pages > 1 ? "s" : ""} · ${taille(pdf.taille || 0)}</p>` : ""}
        ${d.description ? `<p>${echap(d.description)}</p>` : ""}
        ${pdf ? `<div class="actions actions--gauche">
            <button class="bouton bouton--plein" id="btn-lire-pdf">Lire le PDF</button>
            <button class="bouton" id="btn-telecharger-pdf">Télécharger</button>
          </div>` : ""}
        <div class="actions">
          ${connecte ? `<button class="bouton" id="btn-modif-doc">Modifier</button><button class="bouton" id="btn-suppr-doc">Supprimer</button>` : ""}
          <button class="bouton ${pdf ? "" : "bouton--plein"}" id="btn-fermer-doc">Fermer</button>
        </div>
      </div>`;
    fenDoc.showModal();
    fenDoc.querySelector("#btn-fermer-doc").onclick = () => fenDoc.close();

    const ouvrirPdf = async (telecharger) => {
      try {
        if (!urlPdf) {
          toast("Chargement du PDF…");
          urlPdf = URL.createObjectURL(enBlob(await db.lireFichier(d.id, pdf.parts), "application/pdf"));
        }
        if (telecharger) {
          const a = document.createElement("a"); a.href = urlPdf; a.download = pdf.nom || `${d.titre}.pdf`; a.click();
        } else if (window.innerWidth < 760) {
          window.open(urlPdf, "_blank");          // sur téléphone, le lecteur PDF du système est plus pratique
        } else {
          fenDoc.querySelector(".fenetre__media").innerHTML = `<iframe class="fenetre__pdf" src="${urlPdf}" title="${echap(d.titre)}"></iframe>`;
        }
      } catch (e) { alert("Lecture du PDF impossible : " + e.message); }
    };
    if (pdf) {
      fenDoc.querySelector("#btn-lire-pdf").onclick = () => ouvrirPdf(false);
      fenDoc.querySelector("#btn-telecharger-pdf").onclick = () => ouvrirPdf(true);
    }
    const m = fenDoc.querySelector("#btn-modif-doc");
    if (m) m.onclick = async () => {
      const v = await fenetreModifier("Modifier le document", [
        { name: "titre", label: "Titre", value: d.titre, required: true },
        { name: "date", label: "Date du document", value: d.date || "", placeholder: "1954, 1954-06 ou 1954-06-12", pattern: "\\d{4}(-\\d{2}(-\\d{2})?)?" },
        { name: "type", label: "Type", type: "select", options: TYPES, value: d.type },
        { name: "description", label: "Description", type: "textarea", value: d.description || "" }
      ]);
      if (!v) return;
      const avant = { titre: d.titre, date: d.date || "", type: d.type, description: d.description || "" };
      try {
        await db.modifierDoc("archives", d.id, v); fenDoc.close(); vueArchives(vue, { db });
        toast("Document modifié", { annuler: async () => { await db.modifierDoc("archives", d.id, avant); toast("Modification annulée"); vueArchives(vue, { db }); } });
      } catch (e) { alert(db.messageErreur(e)); }
    };
    const s = fenDoc.querySelector("#btn-suppr-doc");
    if (s) s.onclick = async () => {
      if (!(await confirmerSuppression(`« ${d.titre} »`))) return;
      try {
        const morceaux = pdf ? await db.lireMorceaux(d.id, pdf.parts) : [];
        await db.supprimerAvecFichier("archives", d.id, pdf ? pdf.parts : 0);
        fenDoc.close(); vueArchives(vue, { db });
        toast(`« ${d.titre} » a été supprimé`, { annuler: async () => {
          await db.restaurer("archives", d, morceaux);
          toast("Document restauré"); vueArchives(vue, { db });
        } });
      }
      catch (e) { alert(db.messageErreur(e)); }
    };
  });
  fenDoc.addEventListener("click", (e) => { if (e.target === fenDoc) fenDoc.close(); });

  /* ---------- Ajout ---------- */
  const fenAjout = vue.querySelector("#fenetre-ajout");
  const form = vue.querySelector("#form-archive");
  const apercu = vue.querySelector("#apercu");
  const info = vue.querySelector("#info-fichier");
  const prog = vue.querySelector("#progression");
  let image = null, pdfFichier = null, pdfPages = 0;
  zoneDepot(form.fichier, "Glissez une photo ou un PDF ici, ou cliquez pour choisir");

  const ouvrirAjout = () => {
    form.reset(); image = null; pdfFichier = null; apercu.hidden = true; info.hidden = true; prog.hidden = true;
    form.fichier.dispatchEvent(new Event("change"));
    fenAjout.showModal();
  };
  const champLot = vue.querySelector("#champ-lot");
  if (champLot) champLot.onchange = () => { const f = champLot.files[0]; champLot.value = ""; if (f) ouvrirImport(f, { db, apres: () => vueArchives(vue, { db }) }); };
  const btnAjout = vue.querySelector("#btn-ajout");
  if (btnAjout) btnAjout.onclick = ouvrirAjout;
  vue.querySelector("#btn-annuler").onclick = () => fenAjout.close();

  form.fichier.addEventListener("change", async () => {
    const f = form.fichier.files[0];
    image = null; pdfFichier = null; apercu.hidden = true; info.hidden = true;
    if (!f) return;
    if (!form.titre.value) form.titre.value = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 80);
    try {
      if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
        if (f.size > PDF_MAX) throw new Error(`PDF trop lourd (${taille(f.size)}). Maximum : ${taille(PDF_MAX)}.`);
        info.hidden = false; info.textContent = "Lecture du PDF…";
        const r = await lirePdf(f);
        image = r.miniature; pdfFichier = f; pdfPages = r.pages;
        info.textContent = `PDF · ${r.pages} page${r.pages > 1 ? "s" : ""} · ${taille(f.size)}`;
      } else {
        image = await compresser(f);
      }
      apercu.src = image; apercu.hidden = false;
    } catch (e) { image = null; pdfFichier = null; info.hidden = true; alert(e.message); }
  });

  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (!image) { alert("Choisissez d'abord une photo ou un PDF."); return; }
    const envoyer = form.querySelector("#btn-envoyer");
    envoyer.disabled = true; envoyer.textContent = "Envoi…";
    const f = new FormData(form);
    const data = {
      titre: f.get("titre").trim(), date: (f.get("date") || "").trim(), type: f.get("type"),
      description: (f.get("description") || "").trim(), image
    };
    try {
      if (pdfFichier) {
        prog.hidden = false;
        const barre = prog.querySelector("span");
        data.fichier = { nom: pdfFichier.name, taille: pdfFichier.size, pages: pdfPages, mime: "application/pdf" };
        await db.ajouterAvecFichier("archives", data, await enBase64(pdfFichier), (x) => { barre.style.width = Math.round(x * 100) + "%"; });
      } else {
        await db.ajouter("archives", data);
      }
      fenAjout.close(); toast("Document ajouté aux archives");
      vueArchives(vue, { db });
    } catch (e) {
      alert(db.messageErreur(e));
      envoyer.disabled = false; envoyer.textContent = "Ajouter aux archives";
    }
  };

  /* ---------- Glisser un fichier n'importe où sur la page ---------- */
  if (connecte) {
    const voile = vue.querySelector("#voile-depot");
    const zone = vue.querySelector("#zone-archives");
    let profondeur = 0;
    const avecFichier = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
    zone.addEventListener("dragenter", (e) => { if (!avecFichier(e) || fenAjout.open) return; e.preventDefault(); profondeur++; voile.hidden = false; });
    zone.addEventListener("dragover", (e) => { if (avecFichier(e) && !fenAjout.open) e.preventDefault(); });
    zone.addEventListener("dragleave", () => { if (--profondeur <= 0) { profondeur = 0; voile.hidden = true; } });
    zone.addEventListener("drop", (e) => {
      if (!avecFichier(e) || fenAjout.open) return;
      e.preventDefault(); profondeur = 0; voile.hidden = true;
      const fi = e.dataTransfer.files[0];
      if (!fi) return;
      if (/\.zip$/i.test(fi.name)) { ouvrirImport(fi, { db, apres: () => vueArchives(vue, { db }) }); return; }
      ouvrirAjout();
      deposer(form.fichier, fi);
    });
  }
}
