// Connexion Google + lecture/écriture du carnet dans Firestore.
// Qui peut écrire est décidé par les règles Firestore (console Firebase), pas ici.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, doc, getDoc, getDocs, setDoc, addDoc, deleteDoc, collection, arrayUnion, writeBatch } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { firebaseConfig } from "./config.js?v=202612261842";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let utilisateur = null;
const abonnes = [];

onAuthStateChanged(auth, (u) => {
  utilisateur = u;
  abonnes.forEach((f) => f(u));
});

export const surConnexion = (f) => { abonnes.push(f); f(utilisateur); };
export const connecter = () => signInWithPopup(auth, new GoogleAuthProvider());
export const deconnecter = () => signOut(auth);
export const estConnecte = () => !!utilisateur;
const signature = () => utilisateur ? String(utilisateur.displayName || utilisateur.email || "").trim().split(/[\s@]/)[0] : "";

// Message lisible quand les règles refusent l'écriture
export const messageErreur = (e) =>
  e && e.code === "permission-denied"
    ? "Ce compte n'est pas autorisé à modifier le carnet."
    : (e && e.message) || "Erreur inconnue";

/* Pièces : un document "pieces/AD-1" = état actuel + historique */
export async function lirePiece(id) {
  const snap = await getDoc(doc(db, "pieces", id));
  return snap.exists() ? snap.data() : null;
}

export async function enregistrerPiece(id, { etat, date, note }) {
  const entree = { etat, date, note, quand: new Date().toISOString(), par: signature() };
  await setDoc(doc(db, "pieces", id), {
    etat, date, note, majLe: entree.quand, historique: arrayUnion(entree)
  }, { merge: true });
  return entree;
}

// Même modification sur plusieurs pièces d'un coup (lots de 400 écritures)
export async function enregistrerPlusieurs(ids, { etat, date, note }) {
  const entree = { etat, date, note, quand: new Date().toISOString(), par: signature(), groupe: ids.length };
  for (let i = 0; i < ids.length; i += 400) {
    const lot = writeBatch(db);
    ids.slice(i, i + 400).forEach((id) => lot.set(doc(db, "pieces", id), {
      etat, date, note, majLe: entree.quand, historique: arrayUnion(entree)
    }, { merge: true }));
    await lot.commit();
  }
  return entree;
}

/* Collections simples : "chronologie", "archives" */
export async function lister(nom) {
  const snap = await getDocs(collection(db, nom));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function ajouter(nom, data) {
  const complet = { ...data, ajouteLe: new Date().toISOString(), par: signature() };
  const ref = await addDoc(collection(db, nom), complet);
  return { id: ref.id, ...complet };
}

export const supprimer = (nom, id) => deleteDoc(doc(db, nom, id));

/* Gros fichiers (PDF) : découpés en morceaux de ~750 Ko, un document Firestore chacun,
   pour rester sous la limite de 1 Mo par document sans Firebase Storage. */
const MORCEAU = 750000;
export async function ajouterAvecFichier(nom, data, base64, progression = () => {}) {
  const parts = Math.ceil(base64.length / MORCEAU);
  const archive = await ajouter(nom, { ...data, fichier: { ...data.fichier, parts } });
  for (let i = 0; i < parts; i++) {
    await setDoc(doc(db, "archives_fichiers", `${archive.id}-${i}`), { archive: archive.id, i, data: base64.slice(i * MORCEAU, (i + 1) * MORCEAU) });
    progression((i + 1) / parts);
  }
  return archive;
}

export async function lireFichier(id, parts) {
  const morceaux = await Promise.all(Array.from({ length: parts }, (_, i) => getDoc(doc(db, "archives_fichiers", `${id}-${i}`))));
  return morceaux.map((m) => (m.exists() ? m.data().data : "")).join("");
}

export async function supprimerAvecFichier(nom, id, parts = 0) {
  await Promise.all(Array.from({ length: parts }, (_, i) => deleteDoc(doc(db, "archives_fichiers", `${id}-${i}`))));
  await deleteDoc(doc(db, nom, id));
}

/* Annuler une suppression : on remet le document tel qu'il était, avec le même id */
export async function restaurer(nom, { id, ...data }, morceaux = []) {
  await setDoc(doc(db, nom, id), data);
  await Promise.all(morceaux.map((m, i) => setDoc(doc(db, "archives_fichiers", `${id}-${i}`), { archive: id, i, data: m })));
}

export async function lireMorceaux(id, parts) {
  const m = await Promise.all(Array.from({ length: parts }, (_, i) => getDoc(doc(db, "archives_fichiers", `${id}-${i}`))));
  return m.map((x) => (x.exists() ? x.data().data : ""));
}

/* Retirer des modifications d'une pièce : on enlève les entrées d'historique choisies
   (repérées par leur horodatage) et l'état revient à la dernière entrée restante.
   Sans entrée restante, la fiche est effacée. Renvoie l'état d'avant, pour « Annuler ». */
export async function retirerEntrees(id, quands) {
  const r = doc(db, "pieces", id);
  const s = await getDoc(r);
  if (!s.exists()) return null;
  const avant = s.data();
  const reste = (avant.historique || []).filter((h) => !quands.has(h.quand));
  let apres = null;
  if (!reste.length) await deleteDoc(r);
  else {
    const der = [...reste].sort((a, b) => b.quand.localeCompare(a.quand))[0];
    apres = { etat: der.etat, date: der.date || "", note: der.note || "", majLe: der.quand, historique: reste };
    await setDoc(r, apres);
  }
  return { avant, apres };
}

export const remettrePiece = (id, data) => setDoc(doc(db, "pieces", id), data);

/* Modifier une entrée d'historique (repérée par son horodatage) : l'état actuel suit la dernière entrée. */
export async function modifierEntree(id, quand, valeurs) {
  const r = doc(db, "pieces", id);
  const s = await getDoc(r);
  if (!s.exists()) return null;
  const avant = s.data();
  const historique = (avant.historique || []).map((h) => h.quand === quand ? { ...h, ...valeurs, modifieLe: new Date().toISOString(), modifiePar: signature() } : h);
  const der = [...historique].sort((a, b) => b.quand.localeCompare(a.quand))[0];
  const apres = { ...avant, etat: der.etat, date: der.date || "", note: der.note || "", historique };
  await setDoc(r, apres);
  return { avant, apres };
}

export const modifierDoc = (nom, id, data) => setDoc(doc(db, nom, id), { ...data, modifieLe: new Date().toISOString() }, { merge: true });
