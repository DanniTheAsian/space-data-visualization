const sightings = [
  { id: 1, year: 1995, date: "1995-07-04", city: "Seattle", state: "WA", lat: 47.61, lng: -122.33, shape: "light", comment: "Klart lys der svævede over byen i ti minutter." },
  { id: 2, year: 1995, date: "1995-08-12", city: "Phoenix", state: "AZ", lat: 33.45, lng: -112.07, shape: "triangle", comment: "Stor trekant med tre lys, helt lydløs." },
  { id: 3, year: 1995, date: "1995-10-31", city: "Chicago", state: "IL", lat: 41.88, lng: -87.63, shape: "fireball", comment: "Orange ildkugle der bevægede sig mod øst." },

  { id: 4, year: 1996, date: "1996-03-02", city: "Denver", state: "CO", lat: 39.74, lng: -104.99, shape: "disk", comment: "Metallisk skive der reflekterede sollyset." },
  { id: 5, year: 1997, date: "1997-05-14", city: "Portland", state: "OR", lat: 45.52, lng: -122.68, shape: "light", comment: "Et kraftigt hvidt lys bevægede sig langsomt over byen." },
  { id: 6, year: 1998, date: "1998-09-21", city: "Dallas", state: "TX", lat: 32.78, lng: -96.80, shape: "circle", comment: "Rundt objekt med blinkende lys." },
  { id: 7, year: 1999, date: "1999-01-17", city: "Miami", state: "FL", lat: 25.76, lng: -80.19, shape: "fireball", comment: "En lysende kugle forsvandt hurtigt mod havet." },

  { id: 8, year: 2000, date: "2000-06-11", city: "Los Angeles", state: "CA", lat: 34.05, lng: -118.24, shape: "disk", comment: "Sølvfarvet skive observeret over byen." },
  { id: 9, year: 2001, date: "2001-02-03", city: "Boston", state: "MA", lat: 42.36, lng: -71.06, shape: "triangle", comment: "Tre lys bevægede sig i formation." },
  { id: 10, year: 2002, date: "2002-11-22", city: "Atlanta", state: "GA", lat: 33.75, lng: -84.39, shape: "light", comment: "Stærkt lys stod stille på himlen." },
  { id: 11, year: 2003, date: "2003-04-18", city: "Las Vegas", state: "NV", lat: 36.17, lng: -115.14, shape: "circle", comment: "Rund genstand bevægede sig hurtigt mod nord." },
  { id: 12, year: 2004, date: "2004-08-09", city: "Detroit", state: "MI", lat: 42.33, lng: -83.05, shape: "fireball", comment: "Orange objekt med lang lysende hale." },

  { id: 13, year: 2005, date: "2005-03-15", city: "San Diego", state: "CA", lat: 32.72, lng: -117.16, shape: "disk", comment: "Flad skive svævede lydløst over horisonten." },
  { id: 14, year: 2006, date: "2006-07-26", city: "Austin", state: "TX", lat: 30.27, lng: -97.74, shape: "triangle", comment: "Sort trekant med lys i hvert hjørne." },
  { id: 15, year: 2007, date: "2007-12-04", city: "New York", state: "NY", lat: 40.71, lng: -74.01, shape: "light", comment: "Flere hvide lys bevægede sig over Manhattan." },
  { id: 16, year: 2008, date: "2008-05-19", city: "Salt Lake City", state: "UT", lat: 40.76, lng: -111.89, shape: "circle", comment: "Lysende cirkel forsvandt pludseligt." },
  { id: 17, year: 2009, date: "2009-09-08", city: "Kansas City", state: "MO", lat: 39.10, lng: -94.58, shape: "fireball", comment: "Rød-orange ildkugle krydsede himlen." },

  { id: 18, year: 2010, date: "2010-02-14", city: "San Francisco", state: "CA", lat: 37.77, lng: -122.42, shape: "disk", comment: "Skiveformet objekt observeret over bugten." },
  { id: 19, year: 2011, date: "2011-06-23", city: "Houston", state: "TX", lat: 29.76, lng: -95.37, shape: "triangle", comment: "Mørk trekant bevægede sig meget langsomt." },
  { id: 20, year: 2012, date: "2012-10-05", city: "Orlando", state: "FL", lat: 28.54, lng: -81.38, shape: "light", comment: "Blinkende lys skiftede retning flere gange." },
  { id: 21, year: 2013, date: "2013-01-29", city: "Charlotte", state: "NC", lat: 35.23, lng: -80.84, shape: "circle", comment: "Kugleformet lys stod stille i flere minutter." },
  { id: 22, year: 2014, date: "2014-08-16", city: "Nashville", state: "TN", lat: 36.16, lng: -86.78, shape: "fireball", comment: "Kraftig orange kugle faldt mod horisonten." },

  { id: 23, year: 2015, date: "2015-03-12", city: "Philadelphia", state: "PA", lat: 39.95, lng: -75.17, shape: "disk", comment: "Metallisk objekt bevægede sig mellem skyerne." },
  { id: 24, year: 2016, date: "2016-07-07", city: "Minneapolis", state: "MN", lat: 44.98, lng: -93.27, shape: "triangle", comment: "Tre grønne lys dannede en trekant." },
  { id: 25, year: 2017, date: "2017-11-18", city: "New Orleans", state: "LA", lat: 29.95, lng: -90.07, shape: "light", comment: "Hvidt lys accelererede pludseligt væk." },
  { id: 26, year: 2018, date: "2018-04-30", city: "Cleveland", state: "OH", lat: 41.50, lng: -81.69, shape: "circle", comment: "Rundt lys bevægede sig i zigzag." },
  { id: 27, year: 2019, date: "2019-09-02", city: "Sacramento", state: "CA", lat: 38.58, lng: -121.49, shape: "fireball", comment: "Stor orange ildkugle bevægede sig langsomt vestpå." },

  { id: 28, year: 2020, date: "2020-02-20", city: "Tampa", state: "FL", lat: 27.95, lng: -82.46, shape: "disk", comment: "Flad genstand med blå lys langs kanten." },
  { id: 29, year: 2021, date: "2021-06-15", city: "Albuquerque", state: "NM", lat: 35.08, lng: -106.65, shape: "triangle", comment: "Sort trekant passerede langsomt over byen." },
  { id: 30, year: 2022, date: "2022-10-09", city: "Boise", state: "ID", lat: 43.62, lng: -116.20, shape: "light", comment: "Kraftigt lys bevægede sig lodret opad." },
  { id: 31, year: 2023, date: "2023-05-27", city: "Oklahoma City", state: "OK", lat: 35.47, lng: -97.52, shape: "circle", comment: "Lysende cirkel bevægede sig hurtigt gennem skyerne." },
  { id: 32, year: 2024, date: "2024-03-19", city: "Raleigh", state: "NC", lat: 35.78, lng: -78.64, shape: "disk", comment: "Sølvfarvet skive observeret i flere minutter." },

  { id: 33, year: 2001, date: "2001-08-18", city: "Seattle", state: "WA", lat: 47.61, lng: -122.33, shape: "fireball", comment: "Orange lys bevægede sig hurtigt mod syd." },
  { id: 34, year: 2004, date: "2004-12-11", city: "Phoenix", state: "AZ", lat: 33.45, lng: -112.07, shape: "triangle", comment: "Fire lys blev observeret i trekantsformation." },
  { id: 35, year: 2007, date: "2007-05-06", city: "Denver", state: "CO", lat: 39.74, lng: -104.99, shape: "light", comment: "Hvidt lys bevægede sig hurtigt mellem skyerne." },
  { id: 36, year: 2010, date: "2010-09-25", city: "Chicago", state: "IL", lat: 41.88, lng: -87.63, shape: "circle", comment: "Rundt objekt med røde og blå lys." },
  { id: 37, year: 2012, date: "2012-06-08", city: "Portland", state: "OR", lat: 45.52, lng: -122.68, shape: "disk", comment: "Mørk skive svævede over byen." },
  { id: 38, year: 2015, date: "2015-10-21", city: "Dallas", state: "TX", lat: 32.78, lng: -96.80, shape: "fireball", comment: "Stor ildkugle bevægede sig langsomt hen over himlen." },
  { id: 39, year: 2018, date: "2018-08-14", city: "Miami", state: "FL", lat: 25.76, lng: -80.19, shape: "triangle", comment: "Tre lys fløj lydløst over kysten." },
  { id: 40, year: 2020, date: "2020-11-03", city: "Las Vegas", state: "NV", lat: 36.17, lng: -115.14, shape: "light", comment: "Meget kraftigt lys stoppede pludseligt på himlen." },
  { id: 41, year: 2022, date: "2022-04-11", city: "Austin", state: "TX", lat: 30.27, lng: -97.74, shape: "circle", comment: "Lysende kugle bevægede sig i en cirkel." },
  { id: 42, year: 2024, date: "2024-09-22", city: "Los Angeles", state: "CA", lat: 34.05, lng: -118.24, shape: "fireball", comment: "Orange objekt bevægede sig hurtigt ud mod Stillehavet." },
];

export default sightings;