import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import { createRoot, type Root } from "react-dom/client";
import { useQuery } from "@tanstack/react-query";

import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";

import { fetchAmbassadors } from "../api/client";
import type { Ambassador } from "../types/ambassador";
import { ClusterLayer } from "./ClusterLayer";
import { AmbassadorPopup } from "./AmbassadorPopup";
import { PulseInfoBox } from "./PulseInfoBox";

const MIN_ZOOM = 2;

const EMPTY_AMBASSADORS: Ambassador[] = [];

interface PopupControllerProps {
  selected: { ambassador: Ambassador; latlng: L.LatLng } | null;
}

function PopupController({ selected }: PopupControllerProps) {
  const map = useMap();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<Root | null>(null);
  const popupRef = useRef<L.Popup | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    const container = document.createElement("div");
    containerRef.current = container;
    rootRef.current = createRoot(container);
    popupRef.current = L.popup({
      maxWidth: 820,
      minWidth: 320,
      closeButton: true,
      autoPan: false,
      keepInView: false,
      className: "wtm-popup-leaflet",
    });

    const ro = new ResizeObserver(() => {
      const popup = popupRef.current;
      if (popup && popup.isOpen()) popup.update();
    });
    ro.observe(container);
    resizeObserverRef.current = ro;

    return () => {
      ro.disconnect();
      resizeObserverRef.current = null;
      const root = rootRef.current;
      rootRef.current = null;
      popupRef.current = null;
      containerRef.current = null;
      queueMicrotask(() => root?.unmount());
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const root = rootRef.current;
    const popup = popupRef.current;
    if (!container || !root || !popup) return;

    if (!selected) {
      map.closePopup(popup);
      return;
    }

    const px = map.latLngToContainerPoint(selected.latlng);
    const size = map.getSize();
    map.panBy(L.point(px.x - size.x / 2, px.y - size.y * 0.7));
    root.render(<AmbassadorPopup ambassador={selected.ambassador} />);
    popup.setLatLng(selected.latlng).setContent(container).openOn(map);
  }, [map, selected]);

  return null;
}

interface ZoomTrackerProps {
  onZoom: (zoom: number) => void;
}

function ZoomTracker({ onZoom }: ZoomTrackerProps) {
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

export function AmbassadorMap() {
  const { data, isPending, isError, error } = useQuery({
    queryKey: ["ambassadors"],
    queryFn: fetchAmbassadors,
  });
  const [selected, setSelected] = useState<
    { ambassador: Ambassador; latlng: L.LatLng } | null
  >(null);
  const [zoom, setZoom] = useState(MIN_ZOOM);

  const ambassadors = data ?? EMPTY_AMBASSADORS;
  const activeCount = useMemo(
    () => ambassadors.filter((a) => a.is_active).length,
    [ambassadors],
  );

  return (
    <div className="relative h-full w-full">
      <MapContainer
        center={[20, 0]}
        zoom={MIN_ZOOM}
        minZoom={MIN_ZOOM}
        worldCopyJump
        scrollWheelZoom
        className="h-full w-full"
        aria-label="Map of WTM Ambassadors worldwide"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          subdomains="abcd"
        />
        <ClusterLayer
          ambassadors={ambassadors}
          onSelect={(ambassador, latlng) => setSelected({ ambassador, latlng })}
        />
        <PopupController selected={selected} />
        <ZoomTracker onZoom={setZoom} />
      </MapContainer>
      {!isPending && !isError && (
        <PulseInfoBox count={activeCount} visible={zoom === MIN_ZOOM} />
      )}
      {isPending && (
        <div
          role="status"
          className="pointer-events-none absolute top-4 left-1/2 z-[1000] -translate-x-1/2 rounded-full bg-white/95 px-4 py-2 text-sm font-medium shadow-md"
        >
          Loading ambassadors…
        </div>
      )}
      {isError && (
        <div
          role="alert"
          className="pointer-events-none absolute top-4 left-1/2 z-[1000] -translate-x-1/2 rounded-full bg-white/95 px-4 py-2 text-sm font-medium shadow-md"
        >
          Couldn't load ambassadors:{" "}
          {error instanceof Error ? error.message : "Unknown error"}
        </div>
      )}
    </div>
  );
}
