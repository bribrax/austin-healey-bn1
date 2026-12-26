// Chronologie : repères fixes tirés du Parts List + événements ajoutés par les éditeurs.
import { echap, dateFr, toast, confirmerSuppression, prenom, fenetreModifier } from "./util.js?v=202612261848";

export const REPERES = [
  { date: "1953-05", titre: "Début de production des BN1", texte: "La série commence au châssis 138031 pour la conduite à gauche (BN.1L).", source: "Parts List, Vehicle Data", fixe: true },
  { date: "1952-10", titre: "Coup de foudre au salon d'Earls Court", texte: "Donald Healey expose sa « Healey Hundred » au salon de Londres. Leonard Lord, le patron d'Austin, conclut un accord le soir de l'ouverture : le lendemain, elle devient l'Austin-Healey 100, construite à Longbridge.", source: "Histoire de la marque", fixe: true },
  { date: "1952", titre: "Le cœur d'une Austin A90 Atlantic", texte: "Pour l'Austin-Healey 100, Donald Healey reprend le moteur et la boîte de l'Austin A90 Atlantic, une berline à levier de vitesses au volant. Il condamne la 1re, trop courte, et monte le levier au plancher : d'où la boîte « 3 vitesses » des BN1 et sa grille à l'envers.", source: "100 Register, Austin-Healey Club UK", fixe: true },
  { date: "1954-02-18", titre: "Sortie d'usine", texte: "Noire, intérieur rouge, capote noire, conduite à gauche. Destinée à Erwin Lutz AG, Zurich (date d'expédition non enregistrée).", source: "Certificat BMIHT", fixe: true },
  { date: "2016-06-07", titre: "Certificat du Heritage Trust", texte: "Copie certifiée du registre d'usine délivrée par le British Motor Industry Heritage Trust (n° 2016/2376).", source: "Certificat BMIHT", fixe: true },
  { date: "1955-08", titre: "Les BN2 prennent le relais", texte: "Fin de la série BN1 : les BN2 démarrent au numéro 228047.", source: "Parts List, Vehicle Data", fixe: true }
];

export async function vueChronologie(vue, { db }) {
  let evenements = [];
  if (db) { try { evenements = await db.lister("chronologie"); } catch { /* lecture impossible : on affiche les repères */ } }

  const tous = [...REPERES, ...evenements].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const connecte = db && db.estConnecte();

  vue.innerHTML = `
    <section class="section">
      <p class="surtitre apparait">Chronologie</p>
      <h2 class="apparait" style="--i:1">Sa vie, depuis l'usine</h2>
      <p class="chapo apparait" style="--i:2">De Longbridge en 1954 à aujourd'hui, ses grandes dates.</p>

      <ol class="frise">
        ${tous.map((e, i) => `
          <li class="frise__item apparait ${e.fixe ? "frise__item--repere" : ""}" style="--i:${i + 3}">
            <span class="frise__date mono">${echap(dateFr(e.date))}</span>
            <div class="frise__carte">
              <strong>${echap(e.titre)}</strong>
              ${e.texte ? `<p>${echap(e.texte)}</p>` : ""}
              <span class="frise__meta mono">${e.fixe ? "Repère · " + echap(e.source) : (e.source ? echap(e.source) + " · " : "") + "Ajouté par " + echap(prenom(e.par) || "—")}</span>
              ${!e.fixe && connecte ? `<span class="frise__actions"><button class="lien-discret" data-modif="${e.id}">Modifier</button><button class="lien-discret" data-suppr="${e.id}">Supprimer</button></span>` : ""}
            </div>
          </li>`).join("")}
      </ol>

      ${connecte ? `
        <form class="formulaire carte-form apparait" id="form-chrono" style="--i:${tous.length + 3}">
          <strong>Ajouter un événement</strong>
          <div class="deux-col">
            <label>Date (année, mois ou jour)
              <input name="date" required placeholder="1954, 1954-06 ou 1954-06-12" pattern="\\d{4}(-\\d{2}(-\\d{2})?)?">
            </label>
            <label>Titre <input name="titre" required maxlength="80" placeholder="Ex. : livrée à Genève"></label>
          </div>
          <label>Détails <textarea name="texte" rows="3" maxlength="600" placeholder="Qui, où, comment…"></textarea></label>
          <button class="bouton bouton--plein" type="submit">Ajouter à la chronologie</button>
        </form>` : `<p class="info apparait">Connexion nécessaire pour ajouter des événements.</p>`}
    </section>`;

  const form = vue.querySelector("#form-chrono");
  if (form) form.onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(form);
    const bouton = form.querySelector("button"); bouton.disabled = true;
    try {
      await db.ajouter("chronologie", { date: f.get("date").trim(), titre: f.get("titre").trim(), texte: (f.get("texte") || "").trim() });
      toast("Événement ajouté");
      vueChronologie(vue, { db });
    } catch (e) { alert(db.messageErreur(e)); bouton.disabled = false; }
  };

  vue.querySelectorAll("[data-modif]").forEach((b) => b.onclick = async () => {
    const ev = evenements.find((x) => x.id === b.dataset.modif);
    const v = await fenetreModifier("Modifier l'événement", [
      { name: "date", label: "Date (année, mois ou jour)", value: ev.date, required: true, placeholder: "1954, 1954-06 ou 1954-06-12", pattern: "\\d{4}(-\\d{2}(-\\d{2})?)?" },
      { name: "titre", label: "Titre", value: ev.titre, required: true },
      { name: "texte", label: "Récit", type: "textarea", value: ev.texte || "" },
      { name: "source", label: "Source", value: ev.source || "" }
    ]);
    if (!v) return;
    const avant = { ...ev };
    try {
      await db.modifierDoc("chronologie", ev.id, v); vueChronologie(vue, { db });
      toast("Événement modifié", { annuler: async () => { await db.restaurer("chronologie", avant); toast("Modification annulée"); vueChronologie(vue, { db }); } });
    } catch (e) { alert(db.messageErreur(e)); }
  });

  vue.querySelectorAll("[data-suppr]").forEach((b) => b.onclick = async () => {
    const ev = evenements.find((x) => x.id === b.dataset.suppr);
    if (!ev || !(await confirmerSuppression(`l'événement « ${ev.titre} »`))) return;
    try {
      await db.supprimer("chronologie", ev.id); vueChronologie(vue, { db });
      toast(`« ${ev.titre} » a été supprimé`, { annuler: async () => {
        await db.restaurer("chronologie", ev); toast("Événement restauré"); vueChronologie(vue, { db });
      } });
    }
    catch (e) { alert(db.messageErreur(e)); }
  });
}
