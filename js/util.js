export const echap = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// "1954-06-12" -> "12.06.1954", "1954-06" -> "06.1954", "1954" -> "1954"
export const dateFr = (s) => s ? String(s).split("-").reverse().join(".") : "";

export const quandFr = (iso) => new Date(iso).toLocaleString("fr-CH", { dateStyle: "short", timeStyle: "short" });

export const mouvementReduit = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Petit message en bas de l'écran
// Petit message en bas de l'écran. Avec `annuler`, un lien « Annuler » souligné reste ~8 s.
// « Brieuc Lamassiaude » -> « Brieuc » (les noms complets ne s'affichent pas en public)
export const prenom = (n) => String(n || "").trim().split(/[\s@]/)[0];

export function toast(texte, { annuler } = {}) {
  document.querySelectorAll(".toast").forEach((x) => x.remove());
  const t = document.createElement("div");
  t.className = "toast";
  t.setAttribute("role", "status");
  t.textContent = texte;
  const duree = annuler ? 8000 : 2600;
  if (annuler) {
    const b = document.createElement("button");
    b.className = "toast__annuler"; b.type = "button"; b.textContent = "Annuler";
    b.onclick = async () => {
      b.disabled = true; t.classList.add("toast--sort");
      setTimeout(() => t.remove(), 300);
      try { await annuler(); } catch (e) { alert("Impossible d'annuler : " + ((e && e.message) || e)); }
    };
    t.append(" ", b);
  }
  // le toast doit passer au-dessus d'une fenêtre ouverte (top layer)
  const ouverte = [...document.querySelectorAll("dialog[open]")].pop();
  (ouverte || document.body).appendChild(t);
  setTimeout(() => t.classList.add("toast--sort"), duree);
  setTimeout(() => t.remove(), duree + 600);
}

// Suppression en deux temps : « Supprimer ? » puis « Vous êtes sûr ? »
export function confirmerSuppression(quoi, { verbe = "Supprimer" } = {}) {
  return new Promise((ok) => {
    const d = document.createElement("dialog");
    d.className = "fenetre confirmer";
    const etape = (n) => {
      d.innerHTML = n === 1
        ? `<h3>${verbe} ${echap(quoi)} ?</h3>
           <div class="actions"><button class="bouton" data-r="non">Annuler</button><button class="bouton bouton--danger" data-r="suite">${verbe}</button></div>`
        : `<h3>Vraiment ?</h3>
           <p>${echap(quoi.charAt(0).toUpperCase() + quoi.slice(1))} va disparaître du carnet. Il restera quelques secondes pour annuler.</p>
           <div class="actions"><button class="bouton" data-r="non">Non, garder</button><button class="bouton bouton--danger" data-r="oui">Oui, ${verbe.toLowerCase()}</button></div>`;
      d.querySelector(n === 1 ? "[data-r=non]" : "[data-r=non]").focus();
    };
    const finir = (r) => { d.close(); d.remove(); ok(r); };
    d.addEventListener("click", (e) => {
      const r = e.target.closest("[data-r]")?.dataset.r;
      if (e.target === d || r === "non") finir(false);
      else if (r === "suite") etape(2);
      else if (r === "oui") finir(true);
    });
    d.addEventListener("cancel", (e) => { e.preventDefault(); finir(false); });
    const parent = [...document.querySelectorAll("dialog[open]")].pop() || document.body;
    parent.appendChild(d);
    etape(1);
    d.showModal();
  });
}

// Petite fenêtre de modification : renvoie les valeurs saisies, ou null si on annule.
// champs : [{ name, label, type: "text" | "textarea" | "select" | "checkbox", value, options, pattern, placeholder, required }]
export function fenetreModifier(titre, champs, { bouton = "Enregistrer" } = {}) {
  return new Promise((ok) => {
    const d = document.createElement("dialog");
    d.className = "fenetre confirmer";
    const champ = (c) => {
      const v = c.value == null ? "" : c.value;
      if (c.type === "select") return `<label>${echap(c.label)}<select name="${c.name}">${c.options.map((o) => `<option ${o === v ? "selected" : ""}>${echap(o)}</option>`).join("")}</select></label>`;
      if (c.type === "textarea") return `<label>${echap(c.label)}<textarea name="${c.name}" rows="4">${echap(v)}</textarea></label>`;
      if (c.type === "checkbox") return `<label class="bascule"><input type="checkbox" name="${c.name}" ${v ? "checked" : ""}> ${echap(c.label)}</label>`;
      return `<label>${echap(c.label)}<input name="${c.name}" value="${echap(v)}" ${c.pattern ? `pattern="${c.pattern}"` : ""} ${c.placeholder ? `placeholder="${echap(c.placeholder)}"` : ""} ${c.required ? "required" : ""}></label>`;
    };
    d.innerHTML = `<form class="formulaire" method="dialog">
      <h3>${echap(titre)}</h3>
      ${champs.map(champ).join("")}
      <div class="actions"><button class="bouton" type="button" data-non>Annuler</button><button class="bouton bouton--plein" type="submit">${echap(bouton)}</button></div>
    </form>`;
    const finir = (r) => { d.close(); d.remove(); ok(r); };
    const f = d.querySelector("form");
    f.onsubmit = (e) => {
      e.preventDefault();
      if (!f.reportValidity()) return;
      const fd = new FormData(f), r = {};
      champs.forEach((c) => { r[c.name] = c.type === "checkbox" ? fd.get(c.name) === "on" : String(fd.get(c.name) || "").trim(); });
      finir(r);
    };
    d.querySelector("[data-non]").onclick = () => finir(null);
    d.addEventListener("cancel", (e) => { e.preventDefault(); finir(null); });
    const parent = [...document.querySelectorAll("dialog[open]")].pop() || document.body;
    parent.appendChild(d);
    d.showModal();
  });
}
