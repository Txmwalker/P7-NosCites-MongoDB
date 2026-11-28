// Partie 1 - Premières requêtes de contrôle
// Depuis la partie 3, listings_paris contient aussi Lyon : on filtre sur { ville: "Paris" }.
db = db.getSiblingDB("noscites");
const c = db.listings_paris;
const PARIS = { ville: "Paris" };

print("> db.listings_paris.countDocuments({ ville: \"Paris\" })                         // nombre de documents");
print("  " + c.countDocuments(PARIS));

print("\n> db.listings_paris.countDocuments({ ville: \"Paris\", has_availability: \"t\" })   // logements avec disponibilités");
print("  " + c.countDocuments({ ...PARIS, has_availability: "t" }));

print("\n> db.listings_paris.aggregate([{ $match: { ville: \"Paris\" } }, { $group: { _id: \"$has_availability\", n: { $sum: 1 } } }])");
c.aggregate([{ $match: PARIS }, { $group: { _id: "$has_availability", n: { $sum: 1 } } }, { $sort: { n: -1 } }])
  .forEach(r => print("  " + JSON.stringify(r)));

print("\n> // contrôle croisé avec le calendrier (jours libres à venir)");
print("> db.listings_paris.countDocuments({ ville: \"Paris\", availability_30: { $gt: 0 } })");
print("  " + c.countDocuments({ ...PARIS, availability_30: { $gt: 0 } }));
print("> db.listings_paris.countDocuments({ ville: \"Paris\", availability_365: { $gt: 0 } })");
print("  " + c.countDocuments({ ...PARIS, availability_365: { $gt: 0 } }));
