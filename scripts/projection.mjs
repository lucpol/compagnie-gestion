// Projection simple (équirectangulaire corrigée à 46,5° N) de la France métropolitaine dans un cadre de 1000 de large.
const LON0 = -5.3, LAT0 = 51.2, K = 1000 / ((9.8 - LON0) * Math.cos((46.5 * Math.PI) / 180));
export const PROJ = (lon, lat) => [(lon - LON0) * Math.cos((46.5 * Math.PI) / 180) * K, (LAT0 - lat) * K];
