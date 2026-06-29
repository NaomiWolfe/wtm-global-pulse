import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";

import { geoToLatLng } from "../../lib/coords";
import type { Ambassador } from "../../types/ambassador";

import { DEFAULT_CENTER, MIN_ZOOM } from "./constants";
import { getMarkerAnchorFraction } from "./markerAnchor";

interface MapFocusControllerProps {
  filteredAmbassadors: Ambassador[];
  selectedCountries: string[];
  allAmbassadors: Ambassador[];
}

export function MapFocusController({
  filteredAmbassadors,
  selectedCountries,
  allAmbassadors,
}: MapFocusControllerProps) {
  const map = useMap();
  const allAmbassadorsRef = useRef(allAmbassadors);
  const prevCountriesRef = useRef(selectedCountries);
  const isFirstRun = useRef(true);
  const autoZoomedToSingle = useRef(false);

  useEffect(() => {
    allAmbassadorsRef.current = allAmbassadors;
  }, [allAmbassadors]);

  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false;
      prevCountriesRef.current = selectedCountries;
      return;
    }

    const countriesChanged = prevCountriesRef.current !== selectedCountries;
    prevCountriesRef.current = selectedCountries;

    if (filteredAmbassadors.length === 1) {
      autoZoomedToSingle.current = true;
      const latlng = geoToLatLng(filteredAmbassadors[0].location.coordinates);
      const targetZoom = Math.max(map.getZoom(), 12);
      // Position marker low on screen so the popup card opens above with room
      // to clear the header + search bar. Mobile uses a lower anchor because
      // the stacked popup layout is taller.
      const size = map.getSize();
      const anchor = getMarkerAnchorFraction();
      const markerPoint = map.project(latlng, targetZoom);
      const centerPoint = L.point(
        markerPoint.x,
        markerPoint.y - size.y * (anchor - 0.5),
      );
      map.flyTo(map.unproject(centerPoint, targetZoom), targetZoom, {
        duration: 0.8,
      });
    } else if (autoZoomedToSingle.current) {
      autoZoomedToSingle.current = false;
      map.flyTo(DEFAULT_CENTER, MIN_ZOOM, { duration: 0.8 });
    } else if (countriesChanged) {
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
      } else {
        map.flyTo(DEFAULT_CENTER, MIN_ZOOM, { duration: 0.8 });
      }
    }
  }, [filteredAmbassadors, selectedCountries, map]);

  return null;
}
