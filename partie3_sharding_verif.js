// Partie 3 - Étape 3 : vérification de la distribution des données entre Paris et Lyon
// Exécution : mongosh "mongodb://localhost:27030" --quiet --file partie3_sharding_verif.js
const ns = "noscites.listings_paris";
const c = db.getSiblingDB("noscites").listings_paris;

print("1) Shards du cluster et zones");
db.getSiblingDB("config").shards.find().forEach(s => print(`   ${s._id.padEnd(6)} zone ${String(s.tags).padEnd(6)} ${s.host}`));

print("\n2) Vue depuis le routeur mongos : " + c.countDocuments() + " documents (" +
  c.countDocuments({ ville: "Paris" }) + " Paris + " + c.countDocuments({ ville: "Lyon" }) + " Lyon)");

print("\n3) Contenu réel de chaque serveur (connexion directe)");
function compter(host, label) {
  const conn = new Mongo(`mongodb://${host}/?directConnection=true&readPreference=secondaryPreferred`);
  const col = conn.getDB("noscites").listings_paris;
  print(`   ${host} ${label.padEnd(30)} Paris ${String(col.countDocuments({ ville: "Paris" })).padStart(6)}   Lyon ${String(col.countDocuments({ ville: "Lyon" })).padStart(5)}`);
  conn.close();
}
compter("localhost:27018", "shard paris, primaire (Paris)");
compter("localhost:27019", "shard paris, copie (Lyon)");
compter("localhost:27022", "shard lyon, primaire (Lyon)");
compter("localhost:27023", "shard lyon, copie (Paris)");

print("\n4) Routage des requêtes (explain sur le routeur)");
function shardsVises(filtre) {
  const e = c.find(filtre).explain("queryPlanner");
  const plan = e.queryPlanner.winningPlan;
  return (plan.shards || []).map(s => s.shardName).join(" + ") + `  (${plan.stage})`;
}
print("   find({ ville: \"Lyon\" })                  -> " + shardsVises({ ville: "Lyon" }));
print("   find({ ville: \"Paris\", room_type: ... }) -> " + shardsVises({ ville: "Paris", room_type: "Private room" }));
print("   find({ room_type: \"Private room\" })      -> " + shardsVises({ room_type: "Private room" }) + " : sans ville, diffusion");
