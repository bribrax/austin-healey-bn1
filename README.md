# Austin-Healey 100 · BN1 L152 152

Carnet d'archives de la voiture : navigation pièce par pièce (voiture → zone → planche), fiches modifiables avec historique, sauvegarde dans Firebase.

## Structure

```
index.html            page unique
css/style.css         style (palette tirée de l'intérieur)
js/app.js             navigation et affichage
js/db.js              connexion Google + Firestore
js/config.js          clés Firebase + liste des éditeurs
data/zones.json       les 8 zones et leurs sous-sections
data/planches/AD.json une planche = image + pièces (numéro, nom, réf., position)
img/                  illustration et planches
firestore.rules       règles de sécurité à coller dans la console Firebase
```

## Ajouter une planche

1. Recadrer le schéma dans le Parts List et l'enregistrer dans `img/planches/XX.png`.
2. Créer `data/planches/XX.json` sur le modèle de `AD.json` (positions `x`, `y` en % de l'image).
3. Dans `data/zones.json`, ajouter `"id": "XX"` à la sous-section correspondante.

## Mise en ligne

GitHub Pages : Settings → Pages → Deploy from a branch → `main` / root.
Le site est ensuite sur https://bribrax.github.io/austin-healey-bn1/
