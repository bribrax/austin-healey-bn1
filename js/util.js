export const echap = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// "1954-06-12" -> "12.06.1954", "1954-06" -> "06.1954", "1954" -> "1954"
export const dateFr = (s) => s ? String(s).split("-").reverse().join(".") : "";

export const quandFr = (iso) => new Date(iso).toLocaleString("fr-CH", { dateStyle: "short", timeStyle: "short" });

export const mouvementReduit = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Petit message en bas de l'écran
export function toast(texte) {
  const t = document.createElement("div");
  t.className = "toast";
  t.setAttribute("role", "status");
  t.textContent = texte;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add("toast--sort"), 2600);
  setTimeout(() => t.remove(), 3200);
}
