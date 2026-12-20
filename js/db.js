// Connexion Google + lecture/écriture du carnet dans Firestore.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, arrayUnion } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { firebaseConfig, EDITEURS } from "./config.js";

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
export const peutModifier = () =>
  !!utilisateur && EDITEURS.map((e) => e.toLowerCase()).includes((utilisateur.email || "").toLowerCase());

// Une pièce = un document "pieces/AD-1" : état actuel + historique.
export async function lirePiece(id) {
  const snap = await getDoc(doc(db, "pieces", id));
  return snap.exists() ? snap.data() : null;
}

export async function enregistrerPiece(id, { etat, date, note }) {
  const entree = {
    etat, date, note,
    quand: new Date().toISOString(),
    par: utilisateur ? (utilisateur.displayName || utilisateur.email) : ""
  };
  await setDoc(doc(db, "pieces", id), {
    etat, date, note,
    majLe: entree.quand,
    historique: arrayUnion(entree)
  }, { merge: true });
  return entree;
}
