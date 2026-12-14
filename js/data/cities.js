/* Felix Continents: well-known world cities (classic script, sets FC.data.cities).
 * SOURCE: hand-made from common knowledge (capital cities and big famous cities). Coordinates were cross-checked against
 *   Natural Earth populated places and Wikipedia, rounded to 2 decimals. No population numbers are kept, on purpose.
 * LICENCE: CC0 (public domain dedication), the list and the numbers are facts.
 * SHAPE: FC.data.cities = [{ id, name, lonlat:[lon,lat], continent, capital:bool, rank:1|2|3 }]
 *   rank 1 = shown first (the most famous), 2 = shown a little closer up, 3 = shown closest. Names are plain English.
 *   Continents use the same ids as FC.data.land. tests/data_cities.test.js checks that each city is on land on its continent.
 * Used by FC.layers.cities in js/globe/layers.js. */
(function () {
  var FC = (window.FC = window.FC || {}); FC.data = FC.data || {};
  function C(id, name, lon, lat, continent, capital, rank) { return { id: id, name: name, lonlat: [lon, lat], continent: continent, capital: !!capital, rank: rank }; }
  FC.data.cities = [
    // Africa
    C('cairo', 'Cairo', 31.24, 30.04, 'africa', 1, 1),
    C('nairobi', 'Nairobi', 36.82, -1.29, 'africa', 1, 2),
    C('cape-town', 'Cape Town', 18.42, -33.92, 'africa', 0, 1),
    C('pretoria', 'Pretoria', 28.19, -25.75, 'africa', 1, 3),
    C('addis-ababa', 'Addis Ababa', 38.75, 9.03, 'africa', 1, 2),
    C('rabat', 'Rabat', -6.84, 34.02, 'africa', 1, 3),
    C('kinshasa', 'Kinshasa', 15.31, -4.32, 'africa', 1, 2),
    C('marrakesh', 'Marrakesh', -7.99, 31.63, 'africa', 0, 3),
    C('lagos', 'Lagos', 3.39, 6.52, 'africa', 0, 2),
    // Asia
    C('tokyo', 'Tokyo', 139.69, 35.69, 'asia', 1, 1),
    C('beijing', 'Beijing', 116.41, 39.9, 'asia', 1, 1),
    C('delhi', 'New Delhi', 77.21, 28.61, 'asia', 1, 1),
    C('mumbai', 'Mumbai', 72.88, 19.08, 'asia', 0, 2),
    C('bangkok', 'Bangkok', 100.5, 13.76, 'asia', 1, 2),
    C('seoul', 'Seoul', 126.98, 37.57, 'asia', 1, 2),
    C('jakarta', 'Jakarta', 106.85, -6.21, 'asia', 1, 2),
    C('dubai', 'Dubai', 55.3, 25.2, 'asia', 0, 2),
    C('riyadh', 'Riyadh', 46.72, 24.71, 'asia', 1, 3),
    C('ankara', 'Ankara', 32.85, 39.93, 'asia', 1, 3),
    C('manila', 'Manila', 120.98, 14.6, 'asia', 1, 3),
    C('hanoi', 'Hanoi', 105.85, 21.03, 'asia', 1, 3),
    C('kathmandu', 'Kathmandu', 85.32, 27.72, 'asia', 1, 3),
    C('shanghai', 'Shanghai', 121.47, 31.23, 'asia', 0, 2),
    C('tehran', 'Tehran', 51.39, 35.69, 'asia', 1, 3),
    // Europe
    C('london', 'London', -0.13, 51.51, 'europe', 1, 1),
    C('paris', 'Paris', 2.35, 48.86, 'europe', 1, 1),
    C('rome', 'Rome', 12.5, 41.9, 'europe', 1, 1),
    C('madrid', 'Madrid', -3.7, 40.42, 'europe', 1, 2),
    C('berlin', 'Berlin', 13.4, 52.52, 'europe', 1, 2),
    C('moscow', 'Moscow', 37.62, 55.75, 'europe', 1, 1),
    C('athens', 'Athens', 23.73, 37.98, 'europe', 1, 2),
    C('stockholm', 'Stockholm', 18.07, 59.33, 'europe', 1, 3),
    C('lisbon', 'Lisbon', -9.14, 38.72, 'europe', 1, 3),
    C('vienna', 'Vienna', 16.37, 48.21, 'europe', 1, 3),
    C('dublin', 'Dublin', -6.26, 53.35, 'europe', 1, 3),
    C('oslo', 'Oslo', 10.75, 59.91, 'europe', 1, 3),
    // North America
    C('washington', 'Washington, D.C.', -77.04, 38.91, 'north-america', 1, 1),
    C('new-york', 'New York', -74.0, 40.71, 'north-america', 0, 1),
    C('mexico-city', 'Mexico City', -99.13, 19.43, 'north-america', 1, 1),
    C('ottawa', 'Ottawa', -75.7, 45.42, 'north-america', 1, 3),
    C('toronto', 'Toronto', -79.38, 43.65, 'north-america', 0, 2),
    C('los-angeles', 'Los Angeles', -118.24, 34.05, 'north-america', 0, 2),
    C('havana', 'Havana', -82.37, 23.11, 'north-america', 1, 3),
    C('chicago', 'Chicago', -87.63, 41.88, 'north-america', 0, 2),
    C('panama-city', 'Panama City', -79.52, 8.98, 'north-america', 1, 3),
    C('guatemala-city', 'Guatemala City', -90.51, 14.63, 'north-america', 1, 3),
    C('vancouver', 'Vancouver', -123.12, 49.28, 'north-america', 0, 3),
    // South America
    C('brasilia', 'Brasilia', -47.93, -15.78, 'south-america', 1, 2),
    C('rio', 'Rio de Janeiro', -43.17, -22.91, 'south-america', 0, 1),
    C('buenos-aires', 'Buenos Aires', -58.38, -34.6, 'south-america', 1, 1),
    C('lima', 'Lima', -77.04, -12.05, 'south-america', 1, 2),
    C('bogota', 'Bogota', -74.07, 4.71, 'south-america', 1, 2),
    C('santiago', 'Santiago', -70.67, -33.45, 'south-america', 1, 2),
    C('quito', 'Quito', -78.47, -0.18, 'south-america', 1, 3),
    C('sao-paulo', 'Sao Paulo', -46.63, -23.55, 'south-america', 0, 2),
    C('la-paz', 'La Paz', -68.15, -16.5, 'south-america', 1, 3),
    C('caracas', 'Caracas', -66.9, 10.48, 'south-america', 1, 3),
    // Oceania
    C('sydney', 'Sydney', 151.21, -33.87, 'oceania', 0, 1),
    C('canberra', 'Canberra', 149.13, -35.28, 'oceania', 1, 2),
    C('melbourne', 'Melbourne', 144.96, -37.81, 'oceania', 0, 2),
    C('wellington', 'Wellington', 174.78, -41.29, 'oceania', 1, 2),
    C('auckland', 'Auckland', 174.76, -36.85, 'oceania', 0, 3),
    C('port-moresby', 'Port Moresby', 147.18, -9.44, 'oceania', 1, 3),
    C('perth', 'Perth', 115.86, -31.95, 'oceania', 0, 3)
  ];
})();
