// Partie 3 - Étape 2 : test de tolérance aux pannes (appelé par partie3_test_panne.ps1, variable PHASE)
// État de chaque membre interrogé directement (rs.status() échoue sous Windows quand un membre est arrêté :
// le message d'erreur réseau du système n'est pas en UTF-8).
function etatMembre(host) {
  try {
    const c = new Mongo(`mongodb://${host}/?directConnection=true&serverSelectionTimeoutMS=1500&connectTimeoutMS=1500`);
    const h = c.getDB("admin").runCommand({ hello: 1 });
    c.close();
    return h.isWritablePrimary ? "PRIMARY" : h.arbiterOnly ? "ARBITER" : h.secondary ? "SECONDARY" : "AUTRE";
  } catch (e) { return "INJOIGNABLE"; }
}
const etat = () => ["localhost:27018", "localhost:27019", "localhost:27020"].map(h => `${h} ${etatMembre(h)}`).join(" | ");
const attendre = (cond, maxMs) => { const t0 = Date.now(); while (!cond() && Date.now() - t0 < maxMs) sleep(500); return Date.now() - t0; };

if (process.env.PHASE === "apres_panne") {
  // connecté directement à Lyon : le serveur de Paris vient de s'arrêter brutalement
  const ms = attendre(() => db.hello().isWritablePrimary, 60000);
  print(`   Lyon élu PRIMARY en ${(ms / 1000).toFixed(1)} s (vote Lyon + arbitre = majorité 2/3)`);
  print("   état : " + etat());
  const c = db.getSiblingDB("noscites").listings_paris;
  print(`   données toujours disponibles sur Lyon : ${c.countDocuments()} documents`);
  db.getSiblingDB("noscites").replication_test.insertOne({ _id: "ecrit-pendant-la-panne", par: "localhost:27019" });
  print("   écriture acceptée pendant la panne de Paris : { _id: \"ecrit-pendant-la-panne\" }");
}

if (process.env.PHASE === "apres_retour") {
  // connecté au ReplicaSet : Paris redémarre, rattrape son retard puis reprend la main (priorité 2 > 1)
  const ms = attendre(() => db.hello().primary === "localhost:27018", 90000);
  print(`   Paris redevenu PRIMARY ${(ms / 1000).toFixed(1)} s après son redémarrage (priorité 2)`);
  print("   état : " + etat());
  const paris = new Mongo("mongodb://localhost:27018/?directConnection=true");
  const doc = paris.getDB("noscites").replication_test.findOne({ _id: "ecrit-pendant-la-panne" });
  print("   document écrit pendant la panne, relu sur Paris : " + (doc ? "présent" : "ABSENT"));
  paris.getDB("noscites").replication_test.deleteOne({ _id: "ecrit-pendant-la-panne" });
  paris.close();
}
