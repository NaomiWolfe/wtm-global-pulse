import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";

import { NEARBY_ZOOM } from "./constants";
import type { NearbyCoords } from "./types";

interface NearbyFocusControllerProps {
  nearby: NearbyCoords | null;
}

export function NearbyFocusController({ nearby }: NearbyFocusControllerProps) {
  const map = useMap();
  const prevNearbyRef = useRef<NearbyCoords | null>(null);

  useEffect(() => {
    if (nearby && nearby !== prevNearbyRef.current) {
      map.flyTo([nearby.lat, nearby.lng], NEARBY_ZOOM, { duration: 0.8 });
    }
    prevNearbyRef.current = nearby;
  }, [nearby, map]);

  return null;
}
