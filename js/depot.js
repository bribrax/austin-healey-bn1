// Zone de dépôt : glisser-déposer un fichier sur un champ <input type="file">.
export function zoneDepot(input, texte = "Glissez un fichier ici ou cliquez pour choisir") {
  const zone = document.createElement("div");
  zone.className = "depot";
  zone.innerHTML = `<span class="depot__icone" aria-hidden="true">⇩</span><span class="depot__texte">${texte}</span><span class="depot__nom mono"></span>`;
  input.classList.add("depot__input");
  input.parentNode.insertBefore(zone, input);
  zone.appendChild(input);
  const nom = zone.querySelector(".depot__nom");
  const maj = () => { nom.textContent = input.files[0] ? input.files[0].name : ""; zone.classList.toggle("depot--plein", !!input.files[0]); };
  input.addEventListener("change", maj);
  ["dragenter", "dragover"].forEach((t) => zone.addEventListener(t, (e) => { e.preventDefault(); zone.classList.add("depot--survol"); }));
  ["dragleave", "drop"].forEach((t) => zone.addEventListener(t, (e) => { e.preventDefault(); zone.classList.remove("depot--survol"); }));
  zone.addEventListener("drop", (e) => {
    const f = e.dataTransfer.files[0];
    if (f) deposer(input, f);
  });
  return zone;
}

// Met un fichier dans le champ comme si on l'avait choisi
export function deposer(input, fichier) {
  const dt = new DataTransfer();
  dt.items.add(fichier);
  input.files = dt.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
}
