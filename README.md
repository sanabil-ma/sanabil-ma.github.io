# Sanabil : le rendement de votre blé avant la moisson

**[Ouvrir Sanabil](https://marouanjebrouni.github.io/sanabil/)** · en arabe, français, anglais et espagnol · sur ordinateur et sur téléphone

[![Sanabil sur ordinateur](captures/ordinateur.jpg)](https://marouanjebrouni.github.io/sanabil/)

L'agriculteur trace son champ sur une carte satellite. Sanabil relit les images et la météo de toute la saison, puis donne un rendement en quintaux par hectare, sa fourchette, ce qui l'explique, et une note à télécharger en PDF.

## Ce qu'on peut faire

- Chercher une commune, tracer un contour ou importer un fichier KML ou GeoJSON.
- Passer la carte en **2D ou en 3D** à tout moment, avec le vrai relief du Maroc.
- Choisir le blé tendre ou le blé dur, la récolte et la date de la prévision.
- Voir le champ pousser, puis lire le résultat et ses raisons.
- Télécharger la note, ou la recevoir par mail.

<img src="captures/telephone.jpg" alt="Sanabil sur téléphone, en arabe" width="260">

## Comment ça marche

Il n'y a pas de serveur de calcul : tout se fait dans le navigateur.

| Fichier | Rôle |
|---|---|
| `js/carte.js`, `js/ble3d.js` | la carte, la vue 2D ou 3D, le blé en relief |
| `js/sources.js` | lit Sentinel-2 (10 m) et la météo NASA POWER pour le champ tracé |
| `js/agronomie.js` | courbe de végétation, pluie, chaleur, bilan hydrique |
| `js/modele.js`, `js/donnees.js` | le modèle, un processus gaussien entraîné sur neuf campagnes |
| `js/note.js` | la note en PDF |
| `js/textes.js` | les textes dans les quatre langues |
| `js/reglages.js` | les seuls réglages à changer à la main |

Le modèle, les données et les scores sont dans **[prediction-rendement-ble](https://github.com/marouanjebrouni/prediction-rendement-ble)**.

## L'essayer sur son ordinateur

    git clone https://github.com/marouanjebrouni/sanabil
    cd sanabil
    python -m http.server 8000

Puis ouvrir http://localhost:8000. Une connexion Internet est nécessaire.

## Limites

- Aucun champ n'a encore été pesé à la récolte. L'erreur est connue à la province (4,7 q/ha en moyenne à la fin de mars, sur une année jamais vue), pas à la parcelle.
- Sanabil aide à décider. Il ne remplace pas une visite du champ.

## Vie privée

Le prénom et le nom servent à préparer la note. Le mail et le métier sont facultatifs. Ces informations et le résultat sont enregistrés dans une feuille privée de Sanabil et ne sont pas publiés ici. Pour les faire effacer : sanabilwheat@gmail.com.

## Sources et licences

- **Images** : contient des données Copernicus Sentinel modifiées, servies par Microsoft Planetary Computer. **Météo** : NASA POWER.
- **Fond de carte** : Esri, Maxar, Earthstar Geographics. **Relief** : Mapzen, AWS Terrain Tiles. **Noms de lieux** : OpenFreeMap, OpenMapTiles, contributeurs OpenStreetMap. **Recherche** : Photon (Komoot).
- **Limites des provinces** : geoBoundaries et contributeurs OpenStreetMap (ODbL), sans valeur officielle. **Rendements** : Haut-Commissariat au Plan, mis en forme par Elbouchti et Derrouz (2026), [Zenodo](https://doi.org/10.5281/zenodo.23443283).
- **Bibliothèques** : MapLibre GL JS, geotiff.js, jsPDF, mapbox-gl-rtl-text (licences dans `lib/`). **Police** : Readex Pro (dans `polices/`). **Photos** : voir `img/LICENCE_photos.txt`.

**Marouan Jebrouni**, ingénieur d'État agronome · [Portfolio](https://marouanjebrouni.github.io/)
