# Source Power BI : les données viennent directement de MongoDB (noscites.listings_paris)
# Power BI : Accueil > Obtenir les données > Script Python. Chaque DataFrame devient une table,
# relue dans MongoDB à chaque actualisation. Interpréteur : Python 3.12 + pandas + pymongo.
# Uniquement des colonnes entières ou texte : un Power BI en français lit les décimaux
# Python (0.5) comme du texte.
import pandas as pd
from pymongo import MongoClient

collection = MongoClient("mongodb://localhost:27017")["noscites"]["listings_paris"]

CHAMPS = ["id", "room_type", "neighbourhood_cleansed", "host_id", "host_is_superhost",
          "instant_bookable", "number_of_reviews", "availability_30", "availability_60", "availability_90"]
annonces = pd.DataFrame(list(collection.find({}, {"_id": 0, **{c: 1 for c in CHAMPS}})))

annonces = annonces.rename(columns={"neighbourhood_cleansed": "quartier"})
annonces["type_logement"] = annonces["room_type"].map({
    "Entire home/apt": "Logement entier", "Private room": "Chambre privée",
    "Hotel room": "Chambre d'hôtel", "Shared room": "Chambre partagée"})
annonces["categorie_hote"] = annonces["host_is_superhost"].map(
    {"t": "Super hôte", "f": "Hôte standard"}).fillna("Non renseigné")
annonces["reservable_instantanement"] = annonces["instant_bookable"].map({"t": "Oui", "f": "Non"})
# jours réservés (non disponibles) sur 3 mois de 30 jours après la collecte (mi-juin -> mi-sept. 2024)
annonces["jours_reserves_m1"] = 30 - annonces["availability_30"]
annonces["jours_reserves_m2"] = 30 - (annonces["availability_60"] - annonces["availability_30"])
annonces["jours_reserves_m3"] = 30 - (annonces["availability_90"] - annonces["availability_60"])
annonces = annonces.drop(columns=["room_type", "host_is_superhost", "instant_bookable",
                                  "availability_30", "availability_60", "availability_90"])

# Référence : superficie officielle des arrondissements en hectares (bois inclus)
quartiers = pd.DataFrame({
    "quartier": ["Louvre", "Bourse", "Temple", "Hôtel-de-Ville", "Panthéon", "Luxembourg",
                 "Palais-Bourbon", "Élysée", "Opéra", "Entrepôt", "Popincourt", "Reuilly", "Gobelins",
                 "Observatoire", "Vaugirard", "Passy", "Batignolles-Monceau", "Buttes-Montmartre",
                 "Buttes-Chaumont", "Ménilmontant"],
    "arrondissement": list(range(1, 21)),
    "superficie_ha": [183, 99, 117, 160, 254, 215, 409, 388, 218, 289, 367,
                      1632, 715, 562, 850, 1631, 567, 601, 679, 598],
})
quartiers["libelle"] = quartiers["quartier"] + " (" + quartiers["arrondissement"].astype(str) + "e)"
