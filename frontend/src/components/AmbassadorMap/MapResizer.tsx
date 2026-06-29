import { useEffect } from "react";
import { useMap } from "react-leaflet";

interface MapResizerProps {
  trigger: unknown;
}

export const MapResizer = ({ trigger }: MapResizerProps) => {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
  }, [trigger, map]);
  return null;
};
