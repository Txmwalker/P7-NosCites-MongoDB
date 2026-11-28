// Partie 3 - Étape 1b : après l'import du CSV de Lyon dans listings_paris (MongoDB Compass),
// marquer les nouveaux documents (ceux qui n'ont pas de champ ville) comme lyonnais, puis vérifier.
// Exécution : mongosh "mongodb://localhost:27017" --quiet --file partie3_2_ville_lyon.js
db = db.getSiblingDB("noscites");
const c = db.listings_paris;

const r = c.updateMany({ ville: { $exists: false } }, { $set: { ville: "Lyon" } });
print(`updateMany({ ville: { $exists: false } }, { $set: { ville: "Lyon" } }) -> ${r.modifiedCount} documents marqués Lyon`);

print("\nRépartition par ville :");
c.aggregate([{ $group: { _id: "$ville", documents: { $sum: 1 } } }, { $sort: { documents: -1 } }])
  .forEach(d => print(`   ${d._id.padEnd(6)} ${String(d.documents).padStart(6)}`));
print(`   Total  ${String(c.countDocuments()).padStart(6)}`);

print("\nContrôles :");
print("   documents sans ville : " + c.countDocuments({ ville: { $exists: false } }));
const doublons = c.aggregate([{ $group: { _id: "$id", n: { $sum: 1 } } }, { $match: { n: { $gt: 1 } } }, { $count: "n" }]).toArray();
print("   id en double (Paris + Lyon) : " + (doublons.length ? doublons[0].n : 0));
const qLyon = c.distinct("neighbourhood_cleansed", { ville: "Lyon" });
print(`   quartiers des annonces lyonnaises : ${qLyon.length} (${qLyon.slice(0, 4).join(", ")}, …)`);
