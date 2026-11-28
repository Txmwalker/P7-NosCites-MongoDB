// Vérification de la restauration : base noscites, collection listings_paris
// Depuis la partie 3, la collection contient aussi Lyon : on vérifie la partie parisienne ({ ville: "Paris" }).
db = db.getSiblingDB("noscites");
const PARIS = { ville: "Paris" };

print("> show collections");
db.getCollectionNames().forEach(c => print("  " + c));

print("\n> db.listings_paris.countDocuments({ ville: \"Paris\" })");
print("  " + db.listings_paris.countDocuments(PARIS));

print("\n> db.listings_paris.distinct(\"id\", { ville: \"Paris\" }).length   // identifiants uniques");
print("  " + db.listings_paris.distinct("id", PARIS).length);

print("\n> db.listings_paris.findOne({ ville: \"Paris\" }, {...})   // extrait d'un document");
printjson(db.listings_paris.findOne(PARIS, {
  id: 1, name: 1, host_id: 1, last_scraped: 1, neighbourhood_cleansed: 1,
  room_type: 1, accommodates: 1, price: 1, availability_30: 1,
  review_scores_rating: 1, instant_bookable: 1
}));
