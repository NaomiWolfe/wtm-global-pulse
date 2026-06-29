import { useEffect } from "react";
import { useMap } from "react-leaflet";

interface ZoomTrackerProps {
  onZoom: (zoom: number) => void;
}

export function ZoomTracker({ onZoom }: ZoomTrackerProps) {
  const map = useMap();
  useEffect(() => {
    onZoom(map.getZoom());
    const handler = () => onZoom(map.getZoom());
    map.on("zoomend", handler);
    return () => {
      map.off("zoomend", handler);
    };
  }, [map, onZoom]);
  return null;
}
