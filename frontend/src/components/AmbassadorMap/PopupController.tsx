import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import { createRoot, type Root } from "react-dom/client";

import type { Ambassador } from "../../types/ambassador";
import { AmbassadorPopup } from "../AmbassadorPopup";
import { getMarkerAnchorFraction } from "./markerAnchor";

interface PopupControllerProps {
  selected: { ambassador: Ambassador; latlng: L.LatLng } | null;
  skipPan?: boolean;
  onClose: () => void;
}

export function PopupController({ selected, skipPan, onClose }: PopupControllerProps) {
  const map = useMap();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<Root | null>(null);
  const popupRef = useRef<L.Popup | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const programmaticCloseRef = useRef(false);

  useEffect(() => {
    const container = document.createElement("div");
    containerRef.current = container;
    rootRef.current = createRoot(container);
    popupRef.current = L.popup({
      maxWidth: 600,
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

    const handlePopupClose = (e: L.PopupEvent) => {
      if (e.popup === popupRef.current && !programmaticCloseRef.current) {
        onCloseRef.current();
      }
    };
    const closeOnMapInteraction = () => {
      onCloseRef.current();
    };
    map.on("popupclose", handlePopupClose);
    map.on("dragstart", closeOnMapInteraction);
    map.on("zoomstart", closeOnMapInteraction);

    return () => {
      map.off("popupclose", handlePopupClose);
      map.off("dragstart", closeOnMapInteraction);
      map.off("zoomstart", closeOnMapInteraction);
      ro.disconnect();
      resizeObserverRef.current = null;
      const root = rootRef.current;
      rootRef.current = null;
      popupRef.current = null;
      containerRef.current = null;
      queueMicrotask(() => root?.unmount());
    };
  }, [map]);

  useEffect(() => {
    const container = containerRef.current;
    const root = rootRef.current;
    const popup = popupRef.current;
    if (!container || !root || !popup) return;

    if (!selected) {
      programmaticCloseRef.current = true;
      map.closePopup(popup);
      programmaticCloseRef.current = false;
      return;
    }

    if (!skipPan) {
      const px = map.latLngToContainerPoint(selected.latlng);
      const size = map.getSize();
      const anchor = getMarkerAnchorFraction();
      map.panBy(L.point(px.x - size.x / 2, px.y - size.y * anchor));
    }
    root.render(<AmbassadorPopup ambassador={selected.ambassador} />);
    programmaticCloseRef.current = true;
    popup.setLatLng(selected.latlng).setContent(container).openOn(map);
    programmaticCloseRef.current = false;
  }, [map, selected, skipPan]);

  return null;
}
