// Partie 1 - Affichage du premier document avec le type BSON réel de chaque champ
// (type renvoyé par le serveur via $type ; textes longs tronqués à 32 caractères pour l'affichage)
db = db.getSiblingDB("noscites");
const rows = db.listings_paris.aggregate([
  { $match: { ville: "Paris" } },                        // la collection contient aussi Lyon depuis la partie 3
  { $limit: 1 },                                         // premier document (ordre naturel)
  { $unset: "ville" },                                   // champ ajouté en partie 3 : on montre le document importé
  { $project: { kv: { $objectToArray: "$$ROOT" } } },
  { $unwind: "$kv" },
  { $project: { _id: 0, k: "$kv.k", t: { $type: "$kv.v" }, v: "$kv.v" } }
]).toArray();

function show(v) {
  let s = (v instanceof ObjectId) ? v.toString() : (typeof v === "string" ? JSON.stringify(v) : String(v));
  s = s.replace(/\s+/g, " ");
  return s.length > 32 ? s.slice(0, 31) + "…\"" : s;
}

print(`> db.listings_paris.findOne()      // ${rows.length} champs (dont _id), tous au premier niveau : aucun sous-document`);
const half = Math.ceil(rows.length / 2);
const pad = (s, n) => (s + " ".repeat(n)).slice(0, n);
const cell = r => r === undefined ? "" : pad(r.k, 45) + pad(r.t, 9) + pad(show(r.v), 35);
for (let i = 0; i < half; i++) print(cell(rows[i]) + "│ " + cell(rows[i + half]));
