# Power BI : connexion à MongoDB et tableau de bord NosCités

## 1. Indiquer à Power BI le bon Python (une seule fois)
Fichier > Options et paramètres > Options > **Script Python**.
Dossier de base Python : `%LOCALAPPDATA%\Programs\Python\Python312`.
Ce Python a déjà pandas et pymongo. Celui du Microsoft Store ne marche pas avec Power BI.

## 2. Se connecter à MongoDB
1. Accueil > Obtenir les données > Plus… > **Autres > Script Python** > Se connecter.
2. Colle tout le contenu de `powerbi_source_mongodb.py`, puis clique sur OK.
3. Dans le Navigateur, coche **annonces** et **quartiers**, puis clique sur **Charger**.
   Le chargement des 95 885 annonces prend environ 30 s.
4. Vue **Modèle** : vérifie qu'il y a une relation entre `quartiers[quartier]` et `annonces[quartier]`, de 1 vers plusieurs.
   Si elle n'y est pas, fais glisser `quartier` d'une table sur l'autre.

> **Capture n° 1** : la fenêtre « Script Python » avec le script collé.
> **Capture n° 2** : le Navigateur avec les deux tables.

## 3. Mesures
Clic droit sur la table **annonces** > Nouvelle mesure. Crée une mesure par ligne :

```
Annonces = COUNTROWS(annonces)
Hôtes = DISTINCTCOUNT(annonces[host_id])
Taux juin-juil. = DIVIDE(AVERAGE(annonces[jours_reserves_m1]), 30)
Taux juil.-août = DIVIDE(AVERAGE(annonces[jours_reserves_m2]), 30)
Taux août-sept. = DIVIDE(AVERAGE(annonces[jours_reserves_m3]), 30)
Médiane avis = MEDIAN(annonces[number_of_reviews])
Annonces par km² = DIVIDE([Annonces], SUM(quartiers[superficie_ha]) / 100)
```
Note : le script n'envoie que des entiers. Un Power BI en français lit les décimaux Python (0.5) comme du texte.
Si `quartiers[superficie_ha]` arrive en texte, passe-la en « Nombre entier » (vue Table > Outils de colonne).
```
```
Pour les trois mesures « Taux » : sélectionne la mesure, puis Outils de mesure > Format **Pourcentage**, 1 décimale.

## 4. Visuels (une page, titre « NosCités – Locations courte durée à Paris, juin 2024 »)
| Visuel | Champs |
|---|---|
| 4 **cartes** en haut | Annonces · Hôtes · Taux juin-juil. · Médiane avis |
| **Graphique à barres groupées** « Densité par quartier » | Axe Y : `quartiers[libelle]` · Axe X : Annonces par km² (tri décroissant) |
| **Histogramme groupé** « Taux de réservation par type et par mois » | Axe X : `type_logement` · Axe Y : les 3 mesures Taux |
| **Graphique à barres** « Quartiers les plus réservés » | Axe Y : `quartier` · Axe X : Taux juin-juil. (tri décroissant) |
| **Histogramme** « Médiane des avis par catégorie d'hôte » | Axe X : `categorie_hote` · Axe Y : Médiane avis |
| **Segment** | `type_logement` (pour filtrer tout le tableau de bord) |

> **Capture n° 3** : le tableau de bord complet.
> **Capture n° 4** (facultative) : Accueil > **Actualiser**. Les données sont relues depuis MongoDB, ce qui prouve la connexion.

Enregistre le rapport sous `NosCites_dashboard.pbix` dans le dossier du projet, et les captures dans `captures/` avec les noms `14_powerbi_script.png`, `15_powerbi_navigateur.png` et `16_powerbi_dashboard.png`.
