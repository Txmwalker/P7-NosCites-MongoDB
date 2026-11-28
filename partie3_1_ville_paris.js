// Partie 3 - Étape 1a : marquer les annonces existantes comme parisiennes AVANT d'importer Lyon
// Exécution : mongosh "mongodb://localhost:27017" --quiet --file partie3_1_ville_paris.js
// On ne touche qu'aux documents qui n'ont pas encore de champ ville : le script peut être relancé sans risque.
db = db.getSiblingDB("noscites");
const c = db.listings_paris;

print("Avant : " + c.countDocuments() + " documents, dont " + c.countDocuments({ ville: { $exists: true } }) + " avec un champ ville");
const r = c.updateMany({ ville: { $exists: false } }, { $set: { ville: "Paris" } });
print(`updateMany({ ville: { $exists: false } }, { $set: { ville: "Paris" } }) -> ${r.matchedCount} trouvés, ${r.modifiedCount} modifiés`);
print("Après : " + JSON.stringify(c.aggregate([{ $group: { _id: "$ville", documents: { $sum: 1 } } }]).toArray()));
