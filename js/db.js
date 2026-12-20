// Connexion Google + lecture/écriture du carnet dans Firestore.
// Qui peut écrire est décidé par les règles Firestore (console Firebase), pas ici.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, doc, getDoc, getDocs, setDoc, addDoc, deleteDoc, collection, arrayUnion, writeBatch } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { firebaseConfig } from "./config.js";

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
const signature = () => utilisateur ? (utilisateur.displayName || utilisateur.email) : "";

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
