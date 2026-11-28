"""Partie 2 - Étape 2 : requêtes complexes avec PyMongo + Polars.

Exécution : python partie2_analyses_polars.py        (toutes les requêtes)
            python partie2_analyses_polars.py 1 3  (seulement les requêtes 1 et 3)
Les tables de résultats sont aussi écrites en CSV dans le dossier resultats/.
"""
import sys
from pathlib import Path

import polars as pl
from pymongo import MongoClient

pl.Config.set_ascii_tables(True)
pl.Config.set_tbl_hide_dataframe_shape(True)
pl.Config.set_tbl_hide_column_data_types(True)
pl.Config.set_tbl_rows(25)
pl.Config.set_float_precision(1)

OUT = Path(__file__).parent / "resultats"
OUT.mkdir(exist_ok=True)

# --- 1. Connexion MongoDB (PyMongo) et chargement en DataFrame Polars -------------
client = MongoClient("mongodb://localhost:27017")
collection = client["noscites"]["listings_paris"]

CHAMPS = ["id", "room_type", "neighbourhood_cleansed", "host_id", "host_is_superhost",
          "number_of_reviews", "availability_30", "availability_60", "availability_90"]
# filtre ville = Paris : la collection contient aussi Lyon depuis la partie 3
# projection : MongoDB ne renvoie que les 9 champs utiles (au lieu de 76)
docs = collection.find({"ville": "Paris"},{"_id": 0, **{c: 1 for c in CHAMPS}})
df = pl.DataFrame(list(docs), infer_schema_length=None, strict=False)
print(f"{df.height} annonces chargées depuis MongoDB ({df.width} colonnes)")

# Contrôle des disponibilités avant le calcul (retour du mentor) :
# - une cellule vide du CSV est importée en "" : le cast la transforme en null au lieu de planter ;
# - les cumuls doivent être cohérents (0 <= a30 <= 30, a30 <= a60 <= a30 + 30, a60 <= a90 <= a60 + 30),
#   sinon le taux sortirait de l'intervalle 0-100 %.
DISPO = ["availability_30", "availability_60", "availability_90"]
df = df.with_columns([pl.col(k).cast(pl.Int64, strict=False) for k in DISPO])
a30, a60, a90 = (pl.col(k) for k in DISPO)
valide = (a30.is_between(0, 30) & (a60 - a30).is_between(0, 30) & (a90 - a60).is_between(0, 30))
nb_manquants = df.filter(pl.any_horizontal([pl.col(k).is_null() for k in DISPO])).height
df_dispo = df.filter(valide)
print(f"Contrôle des disponibilités : {nb_manquants} valeur(s) manquante(s), "
      f"{df.height - df_dispo.height - nb_manquants} cumul(s) incohérent(s) écartés des taux "
      f"-> {df_dispo.height} annonces utilisées pour les taux\n")

# Taux de réservation : jours non disponibles / jours de la période.
# availability_30/60/90 = nb de jours libres dans les 30/60/90 prochains jours
# (collecte du 11-14 juin 2024) -> on découpe en 3 mois de 30 jours.
df_dispo = df_dispo.with_columns(
    (1 - pl.col("availability_30") / 30).alias("mois_1"),
    (1 - (pl.col("availability_60") - pl.col("availability_30")) / 30).alias("mois_2"),
    (1 - (pl.col("availability_90") - pl.col("availability_60")) / 30).alias("mois_3"),
)
MOIS = ["mois_1", "mois_2", "mois_3"]
SEL = set(sys.argv[1:]) or {"1", "2", "3", "4", "5"}
pct = lambda cols: [(pl.col(c) * 100).round(1) for c in cols]


def titre(t):
    print("=" * 78 + f"\n{t}\n" + "=" * 78)


# --- Requête 1 : taux de réservation moyen par mois par type de logement ----------
if "1" in SEL:
    titre("1) Taux de réservation moyen (%) par mois et par type de logement")
    r1 = (df_dispo.group_by("room_type")
            .agg(pl.len().alias("annonces"), *[pl.col(m).mean() for m in MOIS])
            .with_columns(pct(MOIS))
            .sort("annonces", descending=True))
    tous = df_dispo.select(pl.lit("Tous types").alias("room_type"), pl.len().alias("annonces"),
                     *[pl.col(m).mean() for m in MOIS]).with_columns(pct(MOIS))
    r1 = pl.concat([r1, tous.cast(r1.schema)])
    print("mois_1 = mi-juin -> mi-juillet, mois_2 = -> mi-août, mois_3 = -> mi-septembre 2024")
    print(r1)
    r1.write_csv(OUT / "1_taux_reservation_type.csv")

# --- Requête 2 : médiane du nombre d'avis pour tous les logements -----------------
if "2" in SEL:
    titre("2) Médiane du nombre d'avis")
    r2 = df.select(
        pl.col("number_of_reviews").median().alias("mediane_tous"),
        pl.col("number_of_reviews").mean().round(1).alias("moyenne_tous"),
        pl.col("number_of_reviews").filter(pl.col("number_of_reviews") > 0).median()
          .alias("mediane_avec_au_moins_1_avis"),
        (pl.col("number_of_reviews") == 0).sum().alias("annonces_sans_avis"),
    )
    print(r2)
    r2.write_csv(OUT / "2_mediane_avis.csv")

# --- Requête 3 : médiane du nombre d'avis par catégorie d'hôte --------------------
if "3" in SEL:
    titre("3) Médiane du nombre d'avis par catégorie d'hôte")
    categorie = (pl.when(pl.col("host_is_superhost") == "t").then(pl.lit("Super hôte"))
                   .when(pl.col("host_is_superhost") == "f").then(pl.lit("Hôte standard"))
                   .otherwise(pl.lit("Non renseigné")))
    r3 = (df.with_columns(categorie.alias("categorie_hote"))
            .group_by("categorie_hote")
            .agg(pl.len().alias("annonces"),
                 pl.col("host_id").n_unique().alias("hotes"),
                 pl.col("number_of_reviews").median().alias("mediane_avis"),
                 pl.col("number_of_reviews").mean().round(1).alias("moyenne_avis"))
            .sort("annonces", descending=True))
    print(r3)
    r3.write_csv(OUT / "3_mediane_avis_categorie_hote.csv")

    # Complément : catégorie selon la taille de l'hôte (nb d'annonces à Paris)
    taille = df.group_by("host_id").agg(pl.len().alias("nb"))
    r3b = (df.join(taille, on="host_id")
             .with_columns(pl.when(pl.col("nb") == 1).then(pl.lit("1 annonce"))
                             .when(pl.col("nb") <= 5).then(pl.lit("2 à 5 annonces"))
                             .otherwise(pl.lit("6 annonces et +")).alias("taille_hote"))
             .group_by("taille_hote")
             .agg(pl.len().alias("annonces"), pl.col("number_of_reviews").median().alias("mediane_avis"))
             .sort("taille_hote"))
    print("Complément : par taille d'hôte (annonces dans la base)")
    print(r3b)
    r3b.write_csv(OUT / "3b_mediane_avis_taille_hote.csv")

# --- Requête 4 : densité de logements par quartier ---------------------------------
if "4" in SEL:
    titre("4) Densité de logements par quartier (arrondissement)")
    # Superficie officielle des arrondissements en km² (bois de Vincennes et de Boulogne inclus)
    SUPERFICIE = pl.DataFrame({
        "neighbourhood_cleansed": ["Louvre", "Bourse", "Temple", "Hôtel-de-Ville", "Panthéon",
            "Luxembourg", "Palais-Bourbon", "Élysée", "Opéra", "Entrepôt", "Popincourt", "Reuilly",
            "Gobelins", "Observatoire", "Vaugirard", "Passy", "Batignolles-Monceau",
            "Buttes-Montmartre", "Buttes-Chaumont", "Ménilmontant"],
        "arr": list(range(1, 21)),
        "km2": [1.826, 0.992, 1.171, 1.601, 2.541, 2.154, 4.088, 3.881, 2.179, 2.892, 3.666,
                16.324, 7.146, 5.621, 8.502, 16.305, 5.669, 6.005, 6.786, 5.984],
    })
    r4 = (df.group_by("neighbourhood_cleansed").agg(pl.len().alias("annonces"))
            .join(SUPERFICIE, on="neighbourhood_cleansed", how="left")
            .with_columns((pl.col("annonces") / pl.col("km2")).round(0).cast(pl.Int64).alias("annonces_par_km2"),
                          (100 * pl.col("annonces") / pl.col("annonces").sum()).round(1).alias("part_pct"))
            .sort("annonces_par_km2", descending=True)
            .select("arr", "neighbourhood_cleansed", "annonces", "part_pct", "km2", "annonces_par_km2"))
    print(r4)
    print(f"Paris : {df.height} annonces / {SUPERFICIE['km2'].sum():.1f} km² = "
          f"{df.height / SUPERFICIE['km2'].sum():.0f} annonces par km²")
    r4.write_csv(OUT / "4_densite_quartier.csv")

# --- Requête 5 : quartiers avec le plus fort taux de réservation par mois ----------
if "5" in SEL:
    titre("5) Quartiers avec le plus fort taux de réservation moyen (%) par mois")
    r5 = (df_dispo.group_by("neighbourhood_cleansed")
            .agg(pl.len().alias("annonces"), *[pl.col(m).mean() for m in MOIS])
            .with_columns(pl.mean_horizontal(MOIS).alias("moyenne_3_mois"))
            # tri sur les valeurs non arrondies (+ nom en cas d'égalité) : classement stable d'une exécution à l'autre
            .sort(["mois_1", "neighbourhood_cleansed"], descending=[True, False])
            .with_columns(pct(MOIS + ["moyenne_3_mois"])))
    print(r5)
    for m in MOIS:
        top = r5.sort([m, "neighbourhood_cleansed"], descending=[True, False]).head(3)
        print(f"Top 3 {m} : " + ", ".join(f"{q} ({v} %)" for q, v in zip(top["neighbourhood_cleansed"], top[m])))
    r5.write_csv(OUT / "5_taux_reservation_quartier.csv")
