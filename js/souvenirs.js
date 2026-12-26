// Souvenirs de bord : les photos de balades, de sorties et de moments avec la voiture.
// Privé comme les archives : visible seulement une fois connecté.
// Les photos sont compressées dans le navigateur et rangées dans Firestore (collection « souvenirs »).
import { echap, dateFr, toast, confirmerSuppression, prenom, fenetreModifier } from "./util.js?v=202612261848";
import { compresser } from "./archives.js?v=202612261848";
import { zoneDepot } from "./depot.js?v=202612261848";

const DATE_PAT = "\\d{4}(-\\d{2}(-\\d{2})?)?";
const pivot = (id) => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0; return ((Math.abs(h) % 7) - 3) * 0.6; };

export async function vueSouvenirs(vue, { db }) {
  if (!db || !db.estConnecte()) {
    vue.innerHTML = `
      <section class="section">
        <p class="surtitre apparait">Souvenirs de bord</p>
        <h2 class="apparait" style="--i:1">Les moments passés avec elle</h2>
        <div class="prive apparait" style="--i:2">
          <span class="prive__icone" aria-hidden="true">🔒</span>
          <p><b>Les souvenirs sont privés.</b> Les photos ne s'ouvrent qu'après connexion, avec le bouton en haut de la page.</p>
        </div>
      </section>`;
    return;
  }

  let photos = [];
  try { photos = await db.lister("souvenirs"); } catch { /* lecture impossible */ }
  photos.sort((a, b) => String(b.date || b.ajouteLe || "").localeCompare(String(a.date || a.ajouteLe || "")));

  vue.innerHTML = `
    <section class="section souvenirs">
      <p class="surtitre apparait">Souvenirs de bord</p>
      <h2 class="apparait" style="--i:1">Les moments passés avec elle</h2>
      <p class="chapo apparait" style="--i:2">Balades, sorties, garages et rencontres : l'album de la voiture, une photo après l'autre.</p>

      <div class="album">
        <button class="polaroid polaroid--ajout apparait" style="--i:3" id="btn-souvenir">
          <span class="polaroid__photo"><span aria-hidden="true">+</span></span>
          <span class="polaroid__legende">Ajouter des photos</span>
        </button>
        ${photos.map((p, i) => `
          <button class="polaroid apparait" style="--i:${Math.min(i + 4, 20)}; --r:${pivot(p.id)}deg" data-photo="${i}">
            <span class="polaroid__photo"><img src="${p.image}" alt="${echap(p.legende || "Souvenir")}" loading="lazy"></span>
            <span class="polaroid__legende">${echap(p.legende || "")}</span>
            <span class="polaroid__meta mono">${echap([dateFr(p.date), p.lieu].filter(Boolean).join(" · "))}</span>
          </button>`).join("")}
      </div>
      ${photos.length ? "" : `<p class="info apparait" style="--i:4">L'album est encore vide : la première balade l'attend.</p>`}
    </section>

    <dialog class="fenetre" id="fenetre-souvenir">
      <form class="formulaire" id="form-souvenir">
        <h3>Nouveaux souvenirs</h3>
        <label>Photos <input type="file" name="fichiers" accept="image/*" multiple required></label>
        <div class="apercus" id="apercus"></div>
        <label>Légende <input name="legende" maxlength="120" placeholder="Ex. : balade au col du Marchairuz"></label>
        <div class="deux-col">
          <label>Date <input name="date" placeholder="2027, 2027-06 ou 2027-06-12" pattern="${DATE_PAT}"></label>
          <label>Lieu <input name="lieu" maxlength="60" placeholder="Ex. : Genève"></label>
        </div>
        <p class="info" id="info-souvenir">La légende, la date et le lieu s'appliquent à toutes les photos choisies. Chacune se modifie ensuite à part.</p>
        <div class="progression" hidden><span></span></div>
        <div class="actions">
          <button class="bouton" type="button" id="annuler-souvenir">Annuler</button>
          <button class="bouton bouton--plein" type="submit" id="envoyer-souvenir">Ajouter à l'album</button>
        </div>
      </form>
    </dialog>

    <dialog class="fenetre visionneuse" id="visionneuse"></dialog>`;

  /* ---------- Ajout ---------- */
  const fen = vue.querySelector("#fenetre-souvenir");
  const form = vue.querySelector("#form-souvenir");
  const apercus = vue.querySelector("#apercus");
  zoneDepot(form.fichiers, "Glissez des photos ici ou touchez pour choisir");
  vue.querySelector("#btn-souvenir").onclick = () => { form.reset(); apercus.innerHTML = ""; form.fichiers.dispatchEvent(new Event("change")); fen.showModal(); };
  vue.querySelector("#annuler-souvenir").onclick = () => fen.close();
  form.fichiers.addEventListener("change", () => {
    const fs = [...form.fichiers.files].slice(0, 30);
    apercus.innerHTML = fs.map((f) => `<img src="${URL.createObjectURL(f)}" alt="">`).join("");
  });
  // glisser plusieurs fichiers : la zone de dépôt n'en garde qu'un, on les reprend tous ici
  form.fichiers.closest(".depot").addEventListener("drop", (e) => {
    const fs = [...e.dataTransfer.files].filter((f) => f.type.startsWith("image/"));
    if (fs.length > 1) { const dt = new DataTransfer(); fs.forEach((f) => dt.items.add(f)); form.fichiers.files = dt.files; form.fichiers.dispatchEvent(new Event("change")); }
  });
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const fs = [...form.fichiers.files].slice(0, 30);
    if (!fs.length) return;
    const fd = new FormData(form);
    const commun = { legende: (fd.get("legende") || "").trim(), date: (fd.get("date") || "").trim(), lieu: (fd.get("lieu") || "").trim() };
    const btn = vue.querySelector("#envoyer-souvenir"), prog = form.querySelector(".progression"), barre = prog.querySelector("span");
    btn.disabled = true; prog.hidden = false;
    let fait = 0;
    try {
      for (const f of fs) {
        btn.textContent = `Envoi ${fait + 1} / ${fs.length}…`;
        const image = await compresser(f, 1600, 0.75);
        await db.ajouter("souvenirs", { ...commun, image });
        fait++; barre.style.width = Math.round(fait / fs.length * 100) + "%";
      }
      fen.close();
      toast(fs.length > 1 ? `${fs.length} souvenirs ajoutés` : "Souvenir ajouté");
      vueSouvenirs(vue, { db });
    } catch (e) {
      alert((fait ? `${fait} photo(s) ajoutée(s), puis : ` : "") + db.messageErreur(e));
      btn.disabled = false; btn.textContent = "Ajouter à l'album";
      if (fait) vueSouvenirs(vue, { db });
    }
  };

  /* ---------- Visionneuse ---------- */
  const vis = vue.querySelector("#visionneuse");
  let courant = 0;
  const montrer = (i) => {
    courant = (i + photos.length) % photos.length;
    const p = photos[courant];
    vis.innerHTML = `
      <figure class="visionneuse__photo">
        <img src="${p.image}" alt="${echap(p.legende || "Souvenir")}">
        <figcaption>
          <strong>${echap(p.legende || "Sans légende")}</strong>
          <span class="mono">${echap([dateFr(p.date), p.lieu, p.par ? "ajoutée par " + prenom(p.par) : ""].filter(Boolean).join(" · "))}</span>
        </figcaption>
      </figure>
      <div class="visionneuse__barre">
        ${photos.length > 1 ? `<button class="bouton" data-prec aria-label="Photo précédente">←</button>` : ""}
        <span class="mono">${courant + 1} / ${photos.length}</span>
        ${photos.length > 1 ? `<button class="bouton" data-suiv aria-label="Photo suivante">→</button>` : ""}
        <span class="visionneuse__espace"></span>
        <button class="bouton" data-modif>Modifier</button>
        <button class="bouton" data-suppr>Supprimer</button>
        <button class="bouton bouton--plein" data-fermer>Fermer</button>
      </div>`;
    vis.querySelector("[data-fermer]").onclick = () => vis.close();
    const prec = vis.querySelector("[data-prec]"), suiv = vis.querySelector("[data-suiv]");
    if (prec) prec.onclick = () => montrer(courant - 1);
    if (suiv) suiv.onclick = () => montrer(courant + 1);
    vis.querySelector("[data-modif]").onclick = async () => {
      const v = await fenetreModifier("Modifier le souvenir", [
        { name: "legende", label: "Légende", value: p.legende || "" },
        { name: "date", label: "Date", value: p.date || "", placeholder: "2027, 2027-06 ou 2027-06-12", pattern: DATE_PAT },
        { name: "lieu", label: "Lieu", value: p.lieu || "" }
      ]);
      if (!v) return;
      const avant = { legende: p.legende || "", date: p.date || "", lieu: p.lieu || "" };
      try {
        await db.modifierDoc("souvenirs", p.id, v); Object.assign(p, v); montrer(courant);
        toast("Souvenir modifié", { annuler: async () => { await db.modifierDoc("souvenirs", p.id, avant); Object.assign(p, avant); toast("Modification annulée"); montrer(courant); } });
      } catch (e) { alert(db.messageErreur(e)); }
    };
    vis.querySelector("[data-suppr]").onclick = async () => {
      if (!(await confirmerSuppression(p.legende ? `le souvenir « ${p.legende} »` : "cette photo"))) return;
      try {
        await db.supprimer("souvenirs", p.id); vis.close(); vueSouvenirs(vue, { db });
        toast("Souvenir supprimé", { annuler: async () => { await db.restaurer("souvenirs", p); toast("Souvenir rétabli"); vueSouvenirs(vue, { db }); } });
      } catch (e) { alert(db.messageErreur(e)); }
    };
  };
  vue.querySelectorAll("[data-photo]").forEach((b) => b.onclick = () => { montrer(Number(b.dataset.photo)); vis.showModal(); });
  vis.addEventListener("click", (e) => { if (e.target === vis) vis.close(); });
  vis.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" && photos.length > 1) montrer(courant - 1);
    if (e.key === "ArrowRight" && photos.length > 1) montrer(courant + 1);
  });
  // glisser du doigt pour passer d'une photo à l'autre
  let x0 = null;
  vis.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  vis.addEventListener("touchend", (e) => {
    if (x0 == null || photos.length < 2) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) montrer(courant + (dx < 0 ? 1 : -1));
  });
}
