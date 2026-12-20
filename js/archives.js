// Archives : documents photographiés, compressés dans le navigateur et rangés dans Firestore
// (pas besoin de Firebase Storage ni du forfait Blaze).
import { echap, dateFr, toast } from "./util.js";

export const TYPES = ["Historique", "Entretien", "Souvenir", "Administratif", "Presse"];

// Réduit une photo à 1400 px max et la convertit en JPEG (~150 à 400 Ko)
export function compresser(fichier, max = 1400, qualite = 0.72) {
  return new Promise((ok, ko) => {
    const img = new Image();
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      let q = qualite, url = c.toDataURL("image/jpeg", q);
      while (url.length > 900000 && q > 0.35) { q -= 0.1; url = c.toDataURL("image/jpeg", q); }
      URL.revokeObjectURL(img.src);
      url.length > 900000 ? ko(new Error("Image trop lourde, essayez une photo plus petite.")) : ok(url);
    };
    img.onerror = () => ko(new Error("Fichier illisible."));
    img.src = URL.createObjectURL(fichier);
  });
}

let filtre = "Tous";

export async function vueArchives(vue, { db }) {
  let docs = [];
  if (db) { try { docs = await db.lister("archives"); } catch { /* lecture impossible */ } }
  docs.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const connecte = db && db.estConnecte();
  const visibles = filtre === "Tous" ? docs : docs.filter((d) => d.type === filtre);

  vue.innerHTML = `
    <section class="section">
      <p class="surtitre apparait">Archives</p>
      <h2 class="apparait" style="--i:1">Tous les papiers, au même endroit</h2>
      <p class="chapo apparait" style="--i:2">Factures, photos d'époque, pages du History Book : chaque document photographié rejoint le carnet.</p>

      <div class="filtres apparait" style="--i:3" role="group" aria-label="Filtrer par type">
        ${["Tous", ...TYPES].map((t) => `<button class="filtre" aria-pressed="${t === filtre}" data-filtre="${t}">${t}${t !== "Tous" ? ` <span class="mono">${docs.filter((d) => d.type === t).length}</span>` : ""}</button>`).join("")}
      </div>

      <div class="grille-archives">
        ${connecte ? `<button class="carte-ajout apparait" style="--i:4" id="btn-ajout"><span aria-hidden="true">+</span>Photographier un document</button>` : ""}
        ${visibles.map((d, i) => `
          <button class="carte-archive apparait" style="--i:${i + 5}" data-ouvrir="${d.id}">
            <img src="${d.image}" alt="" loading="lazy">
            <span class="carte-archive__texte">
              <strong>${echap(d.titre)}</strong>
              <span class="mono">${echap(dateFr(d.date) || "Date inconnue")}</span>
              <span class="etiquette etiquette--${echap((d.type || "").toLowerCase())}">${echap(d.type)}</span>
            </span>
          </button>`).join("")}
      </div>
      ${!visibles.length ? `<p class="info apparait" style="--i:5">${docs.length ? "Aucun document de ce type." : connecte ? "Le carnet est vide : commencez par le History Book." : "Aucun document pour l'instant."}</p>` : ""}
    </section>

    <dialog class="fenetre" id="fenetre-ajout">
      <form class="formulaire" id="form-archive" method="dialog">
        <h3>Nouveau document</h3>
        <label>Photo ou scan <input type="file" name="fichier" accept="image/*" capture="environment" required></label>
        <img id="apercu" class="apercu" alt="" hidden>
        <label>Titre <input name="titre" required maxlength="80" placeholder="Ex. : facture de restauration"></label>
        <div class="deux-col">
          <label>Date du document <input name="date" placeholder="1954, 1954-06 ou 1954-06-12" pattern="\\d{4}(-\\d{2}(-\\d{2})?)?"></label>
          <label>Type <select name="type">${TYPES.map((t) => `<option>${t}</option>`).join("")}</select></label>
        </div>
        <label>Description <textarea name="description" rows="3" maxlength="800"></textarea></label>
        <div class="actions">
          <button class="bouton" type="button" id="btn-annuler">Annuler</button>
          <button class="bouton bouton--plein" type="submit" id="btn-envoyer">Ajouter aux archives</button>
        </div>
      </form>
    </dialog>

    <dialog class="fenetre fenetre--large" id="fenetre-doc"></dialog>`;

  vue.querySelectorAll("[data-filtre]").forEach((b) => b.onclick = () => { filtre = b.dataset.filtre; vueArchives(vue, { db }); });

  // Visionneuse
  const fenDoc = vue.querySelector("#fenetre-doc");
  vue.querySelectorAll("[data-ouvrir]").forEach((b) => b.onclick = () => {
    const d = docs.find((x) => x.id === b.dataset.ouvrir);
    fenDoc.innerHTML = `
      <img src="${d.image}" alt="${echap(d.titre)}" class="fenetre__image">
      <div class="fenetre__texte">
        <span class="etiquette etiquette--${echap((d.type || "").toLowerCase())}">${echap(d.type)}</span>
        <h3>${echap(d.titre)}</h3>
        <p class="mono">${echap(dateFr(d.date) || "Date inconnue")} · ajouté par ${echap(d.par || "—")}</p>
        ${d.description ? `<p>${echap(d.description)}</p>` : ""}
        <div class="actions">
          ${connecte ? `<button class="bouton" id="btn-suppr-doc">Supprimer</button>` : ""}
          <button class="bouton bouton--plein" id="btn-fermer-doc">Fermer</button>
        </div>
      </div>`;
    fenDoc.showModal();
    fenDoc.querySelector("#btn-fermer-doc").onclick = () => fenDoc.close();
    const s = fenDoc.querySelector("#btn-suppr-doc");
    if (s) s.onclick = async () => {
      if (!confirm("Supprimer ce document des archives ?")) return;
      try { await db.supprimer("archives", d.id); fenDoc.close(); toast("Document supprimé"); vueArchives(vue, { db }); }
      catch (e) { alert(db.messageErreur(e)); }
    };
  });
  fenDoc.addEventListener("click", (e) => { if (e.target === fenDoc) fenDoc.close(); });

  // Ajout
  const fenAjout = vue.querySelector("#fenetre-ajout");
  const form = vue.querySelector("#form-archive");
  const apercu = vue.querySelector("#apercu");
  let image = null;
  const btnAjout = vue.querySelector("#btn-ajout");
  if (btnAjout) btnAjout.onclick = () => { form.reset(); image = null; apercu.hidden = true; fenAjout.showModal(); };
  vue.querySelector("#btn-annuler").onclick = () => fenAjout.close();

  form.fichier.onchange = async () => {
    const f = form.fichier.files[0];
    if (!f) return;
    try { image = await compresser(f); apercu.src = image; apercu.hidden = false; }
    catch (e) { image = null; apercu.hidden = true; alert(e.message); }
  };

  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (!image) { alert("Choisissez d'abord une photo."); return; }
    const envoyer = form.querySelector("#btn-envoyer");
    envoyer.disabled = true; envoyer.textContent = "Envoi…";
    const f = new FormData(form);
    try {
      await db.ajouter("archives", {
        titre: f.get("titre").trim(), date: (f.get("date") || "").trim(), type: f.get("type"),
        description: (f.get("description") || "").trim(), image
      });
      fenAjout.close(); toast("Document ajouté aux archives");
      vueArchives(vue, { db });
    } catch (e) {
      alert(db.messageErreur(e));
      envoyer.disabled = false; envoyer.textContent = "Ajouter aux archives";
    }
  };
}
