// Partie 3 - Étape 2 : initialisation du ReplicaSet rs-noscites et ajout de l'arbitre
// Exécution : mongosh "mongodb://localhost:27018/?directConnection=true" --quiet --file partie3_replicaset_init.js
//
// Choix pour NosCités :
//  - Paris (priorité 2) est le primaire souhaité : l'équipe parisienne fait l'essentiel des écritures (imports).
//  - Lyon (priorité 1) est une copie complète : si Paris tombe, Lyon est élu primaire.
//  - Les tags « site » servent aux préférences de lecture (chaque équipe lit le serveur le plus proche).
//  - L'arbitre ne stocke rien : il donne le 3e vote pour qu'une majorité (2 sur 3) existe même si un site tombe.
const conf = {
  _id: "rs-noscites",
  members: [
    { _id: 0, host: "localhost:27018", priority: 2, tags: { site: "paris" } },
    { _id: 1, host: "localhost:27019", priority: 1, tags: { site: "lyon" } },
  ],
};
let r;
try { r = rs.initiate(conf); } catch (e) { r = { ok: 0, errmsg: e.message }; }
print("rs.initiate -> " + JSON.stringify({ ok: r.ok, info: r.errmsg || "ReplicaSet créé" }));

// Attendre l'élection du primaire
for (let i = 0; i < 60 && !db.hello().isWritablePrimary; i++) sleep(500);
print("primaire élu : " + db.hello().primary);

// MongoDB 5+ : avant d'ajouter un arbitre (architecture Primaire-Secondaire-Arbitre), il faut fixer la
// write concern par défaut du cluster. On garde w:1 pour que Paris continue d'écrire si Lyon est injoignable ;
// les imports massifs demandent explicitement w:"majority" (données présentes sur les deux sites).
printjson(db.adminCommand({ setDefaultRWConcern: 1, defaultWriteConcern: { w: 1 } }).defaultWriteConcern);

try { r = rs.addArb("localhost:27020"); } catch (e) { r = { ok: 0, errmsg: e.message }; }
print("rs.addArb(\"localhost:27020\") -> " + JSON.stringify({ ok: r.ok, info: r.errmsg || "arbitre ajouté" }));

for (let i = 0; i < 40; i++) {
  const m = rs.status().members;
  if (m.length === 3 && m.every(x => [1, 2, 7].includes(x.state))) break;
  sleep(500);
}
print("\nrs.status() :");
const prio = Object.fromEntries(rs.conf().members.map(m => [m.host, m]));
rs.status().members.forEach(m => print(
  `   ${m.name.padEnd(16)} ${m.stateStr.padEnd(10)} priorité ${prio[m.name].priority}  ` +
  `${prio[m.name].arbiterOnly ? "(arbitre)" : "site " + prio[m.name].tags.site}`));
