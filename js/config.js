// Configuration Firebase (ces clés ne sont pas secrètes pour une app web).
// Les adresses autorisées à modifier le carnet sont dans les règles Firestore (console Firebase).
export const firebaseConfig = {
  apiKey: "AIzaSyBJFaK07Z-wwv0yWnGBfFhp_pA2yGkU-Y8",
  authDomain: "austin-healey-bn1.firebaseapp.com",
  projectId: "austin-healey-bn1",
  storageBucket: "austin-healey-bn1.firebasestorage.app",
  messagingSenderId: "279206204753",
  appId: "1:279206204753:web:888a53e8f813be074aef70"
};

// Les trophées ne comptent que ce qui est ajouté à partir de cette date (le jour du cadeau),
// pour que la préparation du carnet ne les débloque pas. Format AAAA-MM-JJ.
export const TROPHEES_DEPUIS = "2026-12-24";
