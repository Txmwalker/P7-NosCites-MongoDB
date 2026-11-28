# NosCités : restaurer et analyser une base MongoDB

Projet 7 du parcours Data Engineer d'OpenClassrooms : « Concevez et analysez une base de données NoSQL ».

NosCités est une association qui surveille les locations de courte durée à Paris et à Lyon. Elle a perdu sa base de données parisienne. Ce projet la restaure dans MongoDB à partir d'une sauvegarde CSV, vérifie que les données sont cohérentes, analyse les annonces et met les résultats à disposition dans un tableau de bord Power BI.

**Présentation du projet : [`Presentation_P7_NosCites.pptx`](Presentation_P7_NosCites.pptx)**

## Outils

- **MongoDB 8.0** : `mongoimport`, `mongosh` et MongoDB Compass
- **Python** : PyMongo et Polars, pour les analyses
- **Power BI Desktop** : connecté à MongoDB par une source « Script Python » (pandas + pymongo)

## Contenu du dépôt

| Étape | Fichiers | Rôle |
|---|---|---|
| Partie 1 · Import | `import_listings.bat` | Import du CSV avec `mongoimport` (base `noscites`, collection `listings_paris`) |
| Partie 1 · Vérification | `verifier_import.bat`, `verifier_import.js` | Nombre de documents et unicité des `id` |
| Partie 1 · Exploration | `partie1_premier_document.js`, `partie1_requetes.js` | Premier document avec ses types BSON, comptages |
| Contrôle qualité | `controle_disponibilites.js` | Vérifie les champs `availability_*` (valeurs vides, cumuls incohérents) |
| Partie 2 · Étape 1 | `partie2_requetes.js` | 6 requêtes mongosh (types de logement, hôtes, super hôtes…) |
| Partie 2 · Étape 2 | `partie2_analyses_polars.py`, `resultats/` | 5 analyses avec PyMongo et Polars, résultats exportés en CSV |
| Partie 2 · Étape 3 | `NosCites_dashboard.pbix`, `powerbi_source_mongodb.py`, `guide_powerbi.md` | Tableau de bord Power BI connecté à MongoDB |
| Partie 3 · Étape 1 | `partie3_1_ville_paris.js`, `import_lyon.bat`, `partie3_2_ville_lyon.js` | Ajout de `ville: "Paris"`, import de Lyon dans la même collection (sans `--drop`), marquage `ville: "Lyon"` et contrôles |
| Partie 3 · Étape 2 | `partie3_replicaset_demarrer.ps1`, `partie3_replicaset_init.js`, `partie3_replicaset_charger.ps1`, `partie3_replication_verif.js`, `partie3_test_panne.ps1`, `partie3_replicaset_arreter.ps1` | ReplicaSet `rs-noscites` : Paris (primaire), Lyon (secondaire), arbitre ; chargement, vérification et test de panne |
| Outil | `lancer_mongosh.bat` | Exécute un script `.js` avec mongosh |
| Captures | `captures/` | Captures d'écran utilisées dans la présentation |

## Principaux résultats (Paris, collecte de juin 2024)

- **Volume** : 95 885 annonces publiées par 71 979 hôtes. 89 % sont des logements entiers.
- **Réservation instantanée** : 23,0 % des annonces.
- **Super hôtes** : 13,9 % des hôtes.
- **Taux d'indisponibilité moyen** : 71 % de mi-juin à mi-juillet, puis environ 50 % les deux mois suivants.
  Il correspond aux jours non disponibles du calendrier (`availability_30`, `_60`, `_90`). Il sert d'estimation du taux de réservation demandé par la consigne. C'est une estimation haute, car une date bloquée par l'hôte n'est pas forcément réservée.
  Les valeurs de disponibilité sont contrôlées avant le calcul (`controle_disponibilites.js` et les scripts Python) : les valeurs vides ou dont les cumuls sont incohérents sont écartées, ce qui garantit un taux entre 0 et 100 %.
- **Nombre d'avis** : la médiane est de 3, contre 24 pour les super hôtes et 2 pour les hôtes standards.
- **Densité** : 910 annonces par km² en moyenne. Elle dépasse 3 000 annonces par km² dans le 3e et le 2e arrondissement.
- **Quartiers les plus indisponibles** : Ménilmontant arrive en tête sur les 3 mois. Les quartiers du nord-est de Paris ont les meilleurs taux.

## Partie 3 : base multi-sites (Paris + Lyon)

La collection `noscites.listings_paris` contient maintenant **105 858 annonces** : 95 885 à Paris et 9 973 à Lyon. Le champ `ville` permet de les distinguer. Les scripts des parties 1 et 2 et la source Power BI filtrent sur `{ ville: "Paris" }`, donc leurs résultats ne changent pas.

**Réplication.** Le ReplicaSet `rs-noscites` est simulé en local sur trois ports :

| Serveur | Port | Rôle |
|---|---|---|
| Paris | 27018 | primaire (priorité 2) |
| Lyon | 27019 | secondaire (priorité 1) |
| Arbitre | 27020 | vote seulement, prévu sur un 3e site |

- **Écritures** : `w: 1` par défaut, pour que Paris continue d'écrire si Lyon est injoignable. Les imports se font en `w: "majority"`, pour que les données soient sur les deux sites avant confirmation.
- **Test de panne** : quand le serveur de Paris s'arrête brutalement, Lyon est élu primaire en environ 15 s, sans perte de données. Au retour de Paris, il reprend la main grâce à sa priorité.

## Reproduire le projet

1. Installer MongoDB, les MongoDB Database Tools et mongosh.
2. Placer `listings_Paris+(1).csv` dans le dossier du projet, puis lancer `import_listings.bat`.
   Le fichier n'est pas versionné : il pèse 193 Mo et vient de la plateforme OpenClassrooms. Ses données proviennent d'Inside Airbnb.
3. Lancer les requêtes mongosh : `mongosh --quiet --file partie2_requetes.js`
4. Lancer les analyses Python :
   ```
   pip install pymongo polars
   python partie2_analyses_polars.py
   ```
5. Pour Power BI, suivre [`guide_powerbi.md`](guide_powerbi.md).
6. Pour la partie 3, placer `listings_Lyon+(1).csv` dans le dossier, puis :
   ```
   mongosh --quiet --file partie3_1_ville_paris.js
   import_lyon.bat
   ```
   `import_lyon.bat` importe Lyon sans `--drop`, puis lance `partie3_2_ville_lyon.js`.
7. Pour le ReplicaSet, lancer dans PowerShell :
   ```
   powershell -ExecutionPolicy Bypass -File partie3_replicaset_demarrer.ps1
   mongosh "mongodb://localhost:27018/?directConnection=true" --quiet --file partie3_replicaset_init.js
   powershell -ExecutionPolicy Bypass -File partie3_replicaset_charger.ps1
   mongosh "mongodb://localhost:27018,localhost:27019/?replicaSet=rs-noscites" --quiet --file partie3_replication_verif.js
   powershell -ExecutionPolicy Bypass -File partie3_test_panne.ps1
   ```
   Pour arrêter les trois serveurs : `powershell -ExecutionPolicy Bypass -File partie3_replicaset_arreter.ps1`.
