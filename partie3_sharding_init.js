// Partie 3 - Étape 3 : création du cluster et distribution de la collection (variable PHASE)
//   PHASE=config : mongosh "mongodb://localhost:27021/?directConnection=true" --quiet --file partie3_sharding_init.js
//   PHASE=lyon   : mongosh "mongodb://localhost:27022/?directConnection=true" --quiet --file partie3_sharding_init.js
//   PHASE=mongos : mongosh "mongodb://localhost:27030" --quiet --file partie3_sharding_init.js
const attendrePrimaire = () => { for (let i = 0; i < 60 && !db.hello().isWritablePrimary; i++) sleep(500); return db.hello().primary; };
const essai = (f) => { try { const r = f(); return r && r.ok === 0 ? "erreur : " + r.errmsg : "ok"; } catch (e) { return "erreur : " + e.message; } };

if (process.env.PHASE === "config") {
  // Serveur de configuration : il stocke la carte des chunks et des zones (1 membre en local, 3 en production)
  print("rs.initiate(cfg-noscites) : " + essai(() => rs.initiate({ _id: "cfg-noscites", configsvr: true,
    members: [{ _id: 0, host: "localhost:27021" }] })));
  print("primaire du serveur de configuration : " + attendrePrimaire());
}

if (process.env.PHASE === "lyon") {
  // Shard de Lyon : primaire à Lyon (priorité 2), copie de secours à Paris (priorité 1), arbitre
  print("rs.initiate(rs-lyon) : " + essai(() => rs.initiate({ _id: "rs-lyon", members: [
    { _id: 0, host: "localhost:27022", priority: 2, tags: { site: "lyon" } },
    { _id: 1, host: "localhost:27023", priority: 1, tags: { site: "paris" } }] })));
  print("primaire du shard lyon : " + attendrePrimaire());
  // (sur un nœud --shardsvr, la write concern par défaut se règle depuis le routeur mongos, pas ici)
  print("rs.addArb(localhost:27024) : " + essai(() => rs.addArb("localhost:27024")));
}

if (process.env.PHASE === "mongos") {
  const ns = "noscites.listings_paris";
  // 1. Write concern du cluster (requis avant d'ajouter des shards Primaire-Secondaire-Arbitre)
  print("1) setDefaultRWConcern w:1 : " + essai(() => db.adminCommand({ setDefaultRWConcern: 1, defaultWriteConcern: { w: 1 } })));
  // 2. Ajout des deux shards (chacun est un ReplicaSet)
  print("2) addShard paris (rs-noscites, contient déjà les 105 858 annonces) : " +
    essai(() => db.adminCommand({ addShard: "rs-noscites/localhost:27018,localhost:27019", name: "paris" })));
  print("   addShard lyon (rs-lyon) : " + essai(() => db.adminCommand({ addShard: "rs-lyon/localhost:27022,localhost:27023", name: "lyon" })));
  // 3. Zones géographiques : chaque shard reçoit l'étiquette de sa ville
  print("3) zone PARIS -> shard paris : " + essai(() => sh.addShardToZone("paris", "PARIS")));
  print("   zone LYON  -> shard lyon  : " + essai(() => sh.addShardToZone("lyon", "LYON")));
  // 4. Clé de sharding { ville, _id } : ville sert au placement, _id permet de découper les chunks d'une même ville
  print("4) index { ville: 1, _id: 1 } : " + essai(() => db.getSiblingDB("noscites").listings_paris.createIndex({ ville: 1, _id: 1 })));
  // Plage d'une ville = [{ ville: V, _id: MinKey }, { ville: V + "\u0000", _id: MinKey }[ : la borne haute est la valeur
  // juste après V. Avec une borne { ville: V, _id: MaxKey }, le chunk suivant commencerait exactement à cette borne et
  // le routeur y enverrait aussi les requêtes { ville: V } (constaté au premier essai). On retire d'abord ces anciennes plages.
  for (const v of ["Paris", "Lyon"]) {
    try { sh.removeRangeFromZone(ns, { ville: v, _id: MinKey }, { ville: v, _id: MaxKey }); } catch (e) {}
  }
  const plage = (v, zone) => sh.updateZoneKeyRange(ns, { ville: v, _id: MinKey }, { ville: v + "\u0000", _id: MinKey }, zone);
  print("   plage ville = Paris -> zone PARIS : " + essai(() => plage("Paris", "PARIS")));
  print("   plage ville = Lyon  -> zone LYON  : " + essai(() => plage("Lyon", "LYON")));
  // 5. Distribution de la collection : le balancer déplace les chunks de Lyon vers le shard lyon
  print("5) sh.shardCollection(" + ns + ", { ville: 1, _id: 1 }) : " + essai(() => sh.shardCollection(ns, { ville: 1, _id: 1 })));
  print("   attente du balancer…");
  const config = db.getSiblingDB("config");
  const coll = config.collections.findOne({ _id: ns });
  // terminé quand chaque plage de ville est découpée à ses bornes et que tous ses chunks sont sur le bon shard
  const cible = { Paris: "paris", Lyon: "lyon" };
  const enPlace = () => Object.entries(cible).every(([v, s]) =>
    config.chunks.countDocuments({ uuid: coll.uuid, "min.ville": v, "min._id": { $type: "minKey" }, shard: s }) === 1 &&
    config.chunks.countDocuments({ uuid: coll.uuid, "min.ville": v, shard: { $ne: s } }) === 0 &&
    config.chunks.countDocuments({ uuid: coll.uuid, "min.ville": v + "\u0000", "min._id": { $type: "minKey" } }) === 1);
  const t0 = Date.now();
  while (Date.now() - t0 < 300000 && !enPlace()) sleep(2000);
  const borne = v => v instanceof MinKey ? "MinKey" : v instanceof MaxKey ? "MaxKey" : JSON.stringify(v);
  const cle = k => `{ ville: ${borne(k.ville)}, _id: ${borne(k._id)} }`;
  print(`   chunks en place après ${Math.round((Date.now() - t0) / 1000)} s :`);
  config.chunks.find({ uuid: coll.uuid }, { _id: 0, shard: 1, min: 1, max: 1 }).sort({ min: 1 }).forEach(c =>
    print(`     ${c.shard.padEnd(6)} ${cle(c.min)} -> ${cle(c.max)}`));
}
