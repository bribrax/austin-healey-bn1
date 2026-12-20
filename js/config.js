// Configuration Firebase (ces clés ne sont pas secrètes pour une app web).
export const firebaseConfig = {
  apiKey: "AIzaSyBJFaK07Z-wwv0yWnGBfFhp_pA2yGkU-Y8",
  authDomain: "austin-healey-bn1.firebaseapp.com",
  projectId: "austin-healey-bn1",
  storageBucket: "austin-healey-bn1.firebasestorage.app",
  messagingSenderId: "279206204753",
  appId: "1:279206204753:web:888a53e8f813be074aef70"
};

// Adresses autorisées à modifier le carnet.
// Garder la même liste dans firestore.rules : c'est là que la sécurité se joue vraiment.
export const EDITEURS = [
  "b.lamassiaude@gmail.com",
  "ADRESSE_DU_PROPRIETAIRE@gmail.com"
];
