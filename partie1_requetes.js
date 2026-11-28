// Partie 1 - Premières requêtes de contrôle
db = db.getSiblingDB("noscites");
const c = db.listings_paris;

print("> db.listings_paris.countDocuments()                       // nombre de documents");
print("  " + c.countDocuments());

print("\n> db.listings_paris.countDocuments({ has_availability: \"t\" })   // logements avec disponibilités");
print("  " + c.countDocuments({ has_availability: "t" }));

print("\n> db.listings_paris.aggregate([{ $group: { _id: \"$has_availability\", n: { $sum: 1 } } }])");
c.aggregate([{ $group: { _id: "$has_availability", n: { $sum: 1 } } }, { $sort: { n: -1 } }])
  .forEach(r => print("  " + JSON.stringify(r)));

print("\n> // contrôle croisé avec le calendrier (jours libres à venir)");
print("> db.listings_paris.countDocuments({ availability_30: { $gt: 0 } })");
print("  " + c.countDocuments({ availability_30: { $gt: 0 } }));
print("> db.listings_paris.countDocuments({ availability_365: { $gt: 0 } })");
print("  " + c.countDocuments({ availability_365: { $gt: 0 } }));
