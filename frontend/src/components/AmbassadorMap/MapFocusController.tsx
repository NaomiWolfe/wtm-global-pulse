import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import { geoToLatLng } from "../../lib/coords";
import type { Ambassador } from "../../types/ambassador";
import { DEFAULT_CENTER, MIN_ZOOM } from "./constants";

interface MapFocusControllerProps {
  selectedAmbassador: Ambassador | null;
  selectedCountries: string[];
  allAmbassadors: Ambassador[];
}

export const MapFocusController = ({
  selectedAmbassador,
  selectedCountries,
  allAmbassadors,
}: MapFocusControllerProps) => {
  const map = useMap();
  const allAmbassadorsRef = useRef(allAmbassadors);
  const selectedAmbassadorRef = useRef(selectedAmbassador);
  const prevCountriesRef = useRef(selectedCountries);
  const isFirstRun = useRef(true);

  useEffect(() => {
    allAmbassadorsRef.current = allAmbassadors;
  }, [allAmbassadors]);

  useEffect(() => {
    selectedAmbassadorRef.current = selectedAmbassador;
  }, [selectedAmbassador]);

  const selectedAmbassadorId = selectedAmbassador?._id ?? null;

  useEffect(() => {
    const a = selectedAmbassadorRef.current;
    if (!a) {
      return;
    }
    const latlng = geoToLatLng(a.location.coordinates);
    const targetZoom = Math.max(map.getZoom(), 12);
    map.flyTo(latlng, targetZoom, { duration: 0.8 });
  }, [selectedAmbassadorId, map]);

  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false;
      prevCountriesRef.current = selectedCountries;
      return;
    }
    if (prevCountriesRef.current === selectedCountries) {
      return;
    }
    prevCountriesRef.current = selectedCountries;

    if (selectedCountries.length === 1) {
      const points = allAmbassadorsRef.current
        .filter((a) => a.location.country === selectedCountries[0])
        .map((a) => geoToLatLng(a.location.coordinates));
      if (points.length > 0) {
        map.flyToBounds(L.latLngBounds(points), {
          padding: [60, 60],
          maxZoom: 8,
          duration: 0.8,
        });
      }
    } else if (selectedCountries.length === 0) {
      map.flyTo(DEFAULT_CENTER, MIN_ZOOM, { duration: 0.8 });
    }
  }, [selectedCountries, map]);

  return null;
};
