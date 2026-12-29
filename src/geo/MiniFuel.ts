// Roadside pumps ("pom mini"), one about every 6 km, on empty blocks of weeds or old
// cement beside a street. Made by scripts/find-minifuel.ts, never by hand.
// Data © OpenStreetMap contributors, ODbL 1.0.

/** Where its middle stands, and where its front looks (degrees clockwise from north). */
export const MINI_FUEL: ReadonlyArray<readonly [lat: number, lon: number, bearing: number]> = [
  [-6.128223, 106.728098, 18.1], // cement
  [-6.130014, 106.780990, 221.1], // cement
  [-6.127147, 106.892324, 356.5], // weeds
  [-6.181547, 106.729362, 76.0], // weeds
  [-6.182236, 106.783508, 2.5], // weeds
  [-6.181773, 106.837221, 347.9], // weeds
  [-6.183701, 106.891622, 188.3], // weeds
  [-6.181255, 106.943338, 269.8], // cement
  [-6.235951, 106.728660, 20.3], // weeds
  [-6.235126, 106.783511, 294.2], // weeds
  [-6.235419, 106.837208, 106.0], // cement
  [-6.235815, 106.891748, 353.5], // weeds
  [-6.235084, 106.945735, 102.5], // weeds
  [-6.290301, 106.728433, 72.8], // weeds
  [-6.291041, 106.783139, 21.1], // cement
  [-6.287710, 106.835428, 327.2], // weeds
  [-6.290006, 106.891318, 173.2], // cement
  [-6.291938, 106.945410, 200.3], // weeds
  [-6.344690, 106.728376, 224.5], // cement
  [-6.344094, 106.782802, 349.3], // cement
  [-6.344974, 106.835541, 220.3], // cement
  [-6.342285, 106.891398, 24.0], // cement
  [-6.345040, 106.945390, 287.4], // cement
];
