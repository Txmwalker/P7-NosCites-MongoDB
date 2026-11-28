// Partie 2 - Étape 1 : requêtes de contrôle de cohérence (à transmettre à l'équipe parisienne)
// Exécution : mongosh "mongodb://localhost:27017" --quiet --file partie2_requetes.js
db = db.getSiblingDB("noscites");
const c = db.listings_paris;
const PARIS = { ville: "Paris" };   // depuis la partie 3, la collection contient aussi Lyon
const pct = (a, b) => (100 * a / b).toFixed(1) + " %";
const total = c.countDocuments(PARIS);
const nbHotes = c.aggregate([{ $match: PARIS }, { $group: { _id: "$host_id" } }, { $count: "n" }]).next().n;

// 1. Nombre d'annonces par type de location
print("1) Annonces par type de location");
print('   db.listings_paris.aggregate([{ $match: { ville: "Paris" } }, { $group: { _id: "$room_type", annonces: { $sum: 1 } } }, { $sort: { annonces: -1 } }])');
c.aggregate([{ $match: PARIS }, 
  { $group: { _id: "$room_type", annonces: { $sum: 1 } } },
  { $sort: { annonces: -1 } }
]).forEach(r => print(`   ${r._id.padEnd(16)} ${String(r.annonces).padStart(6)}  (${pct(r.annonces, total)})`));

// 2. Les 5 annonces avec le plus d'évaluations
print("\n2) Top 5 des annonces par nombre d'évaluations");
print('   db.listings_paris.find({ ville: "Paris" }, { id: 1, name: 1, number_of_reviews: 1 }).sort({ number_of_reviews: -1 }).limit(5)');
c.find(PARIS, { _id: 0, id: 1, name: 1, neighbourhood_cleansed: 1, number_of_reviews: 1 })
  .sort({ number_of_reviews: -1 }).limit(5)
  .forEach(r => print(`   ${String(r.number_of_reviews).padStart(5)} avis | ${String(r.id).padEnd(9)} | ${String(r.name).slice(0, 45)} (${r.neighbourhood_cleansed})`));

// 3. Nombre total d'hôtes différents
print("\n3) Nombre d'hôtes différents");
print('   db.listings_paris.aggregate([{ $match: { ville: "Paris" } }, { $group: { _id: "$host_id" } }, { $count: "hotes" }])');
print(`   ${nbHotes} hôtes`);

// 4. Locations réservables instantanément
const instant = c.countDocuments({ ...PARIS, instant_bookable: "t" });
print("\n4) Locations réservables instantanément");
print('   db.listings_paris.countDocuments({ ville: "Paris", instant_bookable: "t" })');
print(`   ${instant} annonces sur ${total} = ${pct(instant, total)}`);

// 5. Hôtes avec plus de 100 annonces sur les plateformes
print("\n5) Hôtes avec plus de 100 annonces (host_total_listings_count)");
print('   db.listings_paris.aggregate([{ $match: { ville: "Paris" } }, { $match: { host_total_listings_count: { $gt: 100 } } },');
print('     { $group: { _id: "$host_id", nom: { $first: "$host_name" }, total: { $max: "$host_total_listings_count" }, a_paris: { $sum: 1 } } }, { $sort: { total: -1 } }])');
const gros = c.aggregate([{ $match: PARIS }, 
  { $match: { host_total_listings_count: { $gt: 100 } } },
  { $group: { _id: "$host_id", nom: { $first: "$host_name" },
              total: { $max: "$host_total_listings_count" }, a_paris: { $sum: 1 } } },
  { $sort: { total: -1 } }
]).toArray();
print(`   ${gros.length} hôtes sur ${nbHotes} = ${(100 * gros.length / nbHotes).toFixed(2)} % des hôtes`);
gros.slice(0, 10).forEach(r => print(`   ${String(r.total).padStart(5)} annonces au total | ${String(r.a_paris).padStart(4)} à Paris | ${r.nom} (host_id ${r._id})`));
if (gros.length > 10) print(`   … et ${gros.length - 10} autres`);

// 5 bis. Variante : plus de 100 annonces dans Paris (calculated_host_listings_count, calculé sur cette collecte)
const grosParis = c.aggregate([{ $match: PARIS }, 
  { $match: { calculated_host_listings_count: { $gt: 100 } } },
  { $group: { _id: "$host_id", nom: { $first: "$host_name" }, a_paris: { $max: "$calculated_host_listings_count" } } },
  { $sort: { a_paris: -1 } }
]).toArray();
print(`   Variante « plus de 100 annonces à Paris » (calculated_host_listings_count) : ${grosParis.length} hôtes = ${(100 * grosParis.length / nbHotes).toFixed(2)} %`);
print("   " + grosParis.slice(0, 6).map(r => `${r.nom} (${r.a_paris})`).join(", ") + ", …");

// 6. Super hôtes différents
print("\n6) Super hôtes différents");
print('   db.listings_paris.aggregate([{ $match: { ville: "Paris" } }, { $match: { host_is_superhost: "t" } }, { $group: { _id: "$host_id" } }, { $count: "super_hotes" }])');
const sup = c.aggregate([{ $match: PARIS }, 
  { $match: { host_is_superhost: "t" } },
  { $group: { _id: "$host_id" } },
  { $count: "n" }
]).next().n;
print(`   ${sup} super hôtes sur ${nbHotes} = ${pct(sup, nbHotes)} des hôtes`);
