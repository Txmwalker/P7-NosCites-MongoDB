// Contrôle des champs de disponibilité avant le calcul du taux d'indisponibilité
// Exécution : mongosh "mongodb://localhost:27017" --quiet --file controle_disponibilites.js
db = db.getSiblingDB("noscites");
const c = db.listings_paris;
const champs = ["availability_30", "availability_60", "availability_90"];

print("1) Type BSON des valeurs (une valeur vide importée en \"\" serait de type string)");
champs.forEach(k => {
  c.aggregate([{ $group: { _id: { $type: "$" + k }, n: { $sum: 1 }, min: { $min: "$" + k }, max: { $max: "$" + k } } }])
    .forEach(r => print(`   ${k.padEnd(16)} ${String(r._id).padEnd(8)} ${String(r.n).padStart(6)} docs  min ${r.min}  max ${r.max}`));
});

// Cumuls cohérents : 0 <= a30 <= 30, a30 <= a60 <= a30 + 30, a60 <= a90 <= a60 + 30
const nonNumerique = { $or: champs.map(k => ({ [k]: { $not: { $type: "number" } } })) };
const incoherent = { $expr: { $or: [
  { $lt: ["$availability_30", 0] }, { $gt: ["$availability_30", 30] },
  { $lt: ["$availability_60", "$availability_30"] }, { $gt: [{ $subtract: ["$availability_60", "$availability_30"] }, 30] },
  { $lt: ["$availability_90", "$availability_60"] }, { $gt: [{ $subtract: ["$availability_90", "$availability_60"] }, 30] },
] } };
print("\n2) Valeurs manquantes ou non numériques : " + c.countDocuments(nonNumerique));
print("3) Cumuls incohérents (taux hors de 0 à 100 %) : " + c.countDocuments({ $and: [{ $nor: [nonNumerique] }, incoherent] }));
