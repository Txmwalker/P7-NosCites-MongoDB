// Vérification de la restauration : base noscites, collection listings_paris
db = db.getSiblingDB("noscites");

print("> show collections");
db.getCollectionNames().forEach(c => print("  " + c));

print("\n> db.listings_paris.countDocuments()");
print("  " + db.listings_paris.countDocuments());

print("\n> db.listings_paris.distinct(\"id\").length   // identifiants uniques");
print("  " + db.listings_paris.distinct("id").length);

print("\n> db.listings_paris.findOne({}, {...})   // extrait d'un document");
printjson(db.listings_paris.findOne({}, {
  id: 1, name: 1, host_id: 1, last_scraped: 1, neighbourhood_cleansed: 1,
  room_type: 1, accommodates: 1, price: 1, availability_30: 1,
  review_scores_rating: 1, instant_bookable: 1
}));
