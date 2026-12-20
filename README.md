# Austin-Healey 100 · BN1 L152 152

Carnet d'archives de la voiture : le Parts List d'origine (publication 1050) navigable pièce par pièce, des vues éclatées cliquables, des fiches modifiables avec historique, une chronologie, des archives et des trophées.

## Structure

```
index.html              page unique
css/style.css           style (palette tirée de l'intérieur)
js/app.js               navigation : voiture → zone → section → planche
js/chrono.js            chronologie
js/archives.js          archives (photos compressées dans Firestore)
js/trophees.js          vitrine des trophées
js/db.js                connexion Google + Firestore
data/zones.json         les 8 zones de l'illustration
data/catalogue.json     les 28 sections et ~3000 pièces (lues automatiquement dans le Parts List)
data/planches.json      les vues éclatées et la position de chaque repère
img/planches/           schémas d'origine recadrés
img/pages/              toutes les pages du Parts List (référence en cas de doute)
firestore.rules         règles de sécurité à coller dans la console Firebase
```

## Corriger une pièce mal lue

Les pièces ont été lues automatiquement sur le scan : en cas d'erreur, corriger la ligne dans `data/catalogue.json`
(champs `desc`, `ref`, `qte`, `plate`). Ne pas changer `id` : c'est la clé des fiches enregistrées.

## Mise en ligne

GitHub Pages : Settings → Pages → Deploy from a branch → `main` / root.
