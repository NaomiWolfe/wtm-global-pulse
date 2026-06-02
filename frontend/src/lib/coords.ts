import type { LatLngTuple } from "leaflet";
import type { GeoPoint } from "../types/ambassador";

export function geoToLatLng(point: GeoPoint): LatLngTuple {
  const [lng, lat] = point.coordinates;
  return [lat, lng];
}
