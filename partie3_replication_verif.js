// Partie 3 - Étape 2 : vérification de la réplication sur les différentes instances
// Exécution : mongosh "mongodb://localhost:27018,localhost:27019/?replicaSet=rs-noscites" --quiet --file partie3_replication_verif.js
const conf = Object.fromEntries(rs.conf().members.map(m => [m.host, m]));
print("1) État du ReplicaSet " + rs.status().set);
rs.status().members.forEach(m => print(`   ${m.name.padEnd(16)} ${m.stateStr.padEnd(10)} ` +
  (conf[m.name].arbiterOnly ? "(arbitre, sans données)" : `site ${conf[m.name].tags.site}`)));

// Lecture directe de chaque serveur de données (connexion directe, lecture autorisée sur un secondaire)
function compter(host) {
  const conn = new Mongo(`mongodb://${host}/?directConnection=true&readPreference=secondaryPreferred`);
  const c = conn.getDB("noscites").listings_paris;
  const r = { total: c.countDocuments(), paris: c.countDocuments({ ville: "Paris" }), lyon: c.countDocuments({ ville: "Lyon" }) };
  conn.close();
  return r;
}
print("\n2) Documents présents sur chaque serveur de données");
["localhost:27018", "localhost:27019"].forEach(h => {
  const r = compter(h);
  print(`   ${h} (${conf[h].tags.site.padEnd(5)}) : ${r.total} documents = ${r.paris} Paris + ${r.lyon} Lyon`);
});

// Écriture sur le primaire, relecture sur le secondaire
print("\n3) Écriture sur le primaire puis lecture sur le secondaire de Lyon");
const test = db.getSiblingDB("noscites").replication_test;
const marque = { _id: "test-" + new Date().toISOString(), message: "écrit sur le primaire " + db.hello().primary };
test.insertOne(marque, { writeConcern: { w: "majority" } });
print("   insertOne sur " + db.hello().primary + " (w: majority) : " + marque._id);
// La réplication est asynchrone : le secondaire applique l'oplog avec un léger décalage, on réessaie quelques fois.
const lyon = new Mongo("mongodb://localhost:27019/?directConnection=true&readPreference=secondary");
const t0 = Date.now();
let lu = null;
for (let i = 0; i < 50 && !lu; i++) {
  lu = lyon.getDB("noscites").replication_test.findOne({ _id: marque._id });
  if (!lu) sleep(100);
}
print("   relu sur localhost:27019 (Lyon) : " + (lu ? `OK après ${Date.now() - t0} ms, « ${lu.message} »` : "ABSENT après 5 s"));
lyon.close();
