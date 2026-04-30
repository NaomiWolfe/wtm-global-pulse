import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, useMap, ZoomControl } from "react-leaflet";
import L from "leaflet";
import { createRoot, type Root } from "react-dom/client";
import { useQuery } from "@tanstack/react-query";

import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";

import { fetchAmbassadors } from "../api/client";
import {
  applyFilters,
  EMPTY_FILTERS,
  type AppliedFilters,
} from "../lib/filterAmbassadors";
import { geoToLatLng } from "../lib/coords";
import type { Ambassador } from "../types/ambassador";
import { ClusterLayer } from "./ClusterLayer";
import { AmbassadorPopup } from "./AmbassadorPopup";
import { PulseInfoBox } from "./PulseInfoBox";
import { SearchBar } from "./SearchBar";

const MIN_ZOOM = 2;
const DEFAULT_CENTER: L.LatLngTuple = [20, 0];
const EMPTY_AMBASSADORS: Ambassador[] = [];

// Vertical screen position (as fraction of viewport height) where the marker
// should land after panning, leaving room above for the popup card without
// overlapping the header + search bar. Mobile popups are taller (stacked
// layout), so anchor lower.
function getMarkerAnchorFraction(): number {
  return window.innerWidth < 640 ? 0.92 : 0.88;
}

interface PopupControllerProps {
  selected: { ambassador: Ambassador; latlng: L.LatLng } | null;
  skipPan?: boolean;
  onClose: () => void;
}

function PopupController({ selected, skipPan, onClose }: PopupControllerProps) {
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

    const handlePopupClose = (e: L.PopupEvent) => {
      if (e.popup === popupRef.current && !programmaticCloseRef.current) {
        onCloseRef.current();
      }
    };
    map.on("popupclose", handlePopupClose);

    return () => {
      map.off("popupclose", handlePopupClose);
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

interface MapFocusControllerProps {
  filteredAmbassadors: Ambassador[];
  selectedCountries: string[];
  allAmbassadors: Ambassador[];
}

function MapFocusController({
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

export function AmbassadorMap() {
  const { data, isPending, isError, error } = useQuery({
    queryKey: ["ambassadors"],
    queryFn: fetchAmbassadors,
  });
  const [selected, setSelected] = useState<
    { ambassador: Ambassador; latlng: L.LatLng } | null
  >(null);
  const [dismissedAutoId, setDismissedAutoId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [filters, setFilters] = useState<AppliedFilters>(EMPTY_FILTERS);

  const ambassadors = data ?? EMPTY_AMBASSADORS;
  const activeCount = useMemo(
    () => ambassadors.filter((a) => a.is_active).length,
    [ambassadors],
  );

  const availableSkills = useMemo(() => {
    const set = new Set<string>();
    for (const a of ambassadors) for (const s of a.expertise) set.add(s);
    return [...set].sort();
  }, [ambassadors]);

  const availableCountries = useMemo(() => {
    const set = new Set<string>();
    for (const a of ambassadors) set.add(a.location.country);
    return [...set].sort();
  }, [ambassadors]);

  const filteredAmbassadors = useMemo(
    () => applyFilters(ambassadors, filters),
    [ambassadors, filters],
  );

  // When exactly 1 result, auto-open its popup without a manual click
  const autoSelected = useMemo(() => {
    if (filteredAmbassadors.length !== 1) return null;
    const a = filteredAmbassadors[0];
    if (a._id === dismissedAutoId) return null;
    const [lat, lng] = geoToLatLng(a.location.coordinates);
    return { ambassador: a, latlng: L.latLng(lat, lng) };
  }, [filteredAmbassadors, dismissedAutoId]);

  // Manual selection: only keep it if the ambassador is still in the filtered set
  const visibleSelected = useMemo(() => {
    if (!selected) return null;
    return filteredAmbassadors.some((a) => a._id === selected.ambassador._id)
      ? selected
      : null;
  }, [selected, filteredAmbassadors]);

  // Auto-selection takes priority; MapFocusController handles the zoom, so skip pan
  const effectiveSelected = autoSelected ?? visibleSelected;

  function handleSelect(ambassador: Ambassador, latlng: L.LatLng) {
    setDismissedAutoId(null);
    setSelected({ ambassador, latlng });
  }

  function handlePopupClose() {
    if (autoSelected) {
      setDismissedAutoId(autoSelected.ambassador._id);
    }
    setSelected(null);
  }

  return (
    <div className="relative h-full w-full">
      <MapContainer
        center={DEFAULT_CENTER}
        zoom={MIN_ZOOM}
        minZoom={MIN_ZOOM}
        maxBounds={[[-90, -180], [90, 180]]}
        maxBoundsViscosity={1.0}
        scrollWheelZoom
        zoomControl={false}
        className="h-full w-full"
        aria-label="Map of WTM Ambassadors worldwide"
      >
        <ZoomControl position="bottomright" />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png"
          subdomains="abcd"
          noWrap
        />
        <ClusterLayer
          ambassadors={filteredAmbassadors}
          onSelect={handleSelect}
        />
        <PopupController
          selected={effectiveSelected}
          skipPan={Boolean(autoSelected)}
          onClose={handlePopupClose}
        />
        <ZoomTracker onZoom={setZoom} />
        <MapFocusController
          filteredAmbassadors={filteredAmbassadors}
          selectedCountries={filters.countries}
          allAmbassadors={ambassadors}
        />
      </MapContainer>
      {!isPending && !isError && (
        <>
          <SearchBar
            filters={filters}
            onChange={setFilters}
            skills={availableSkills}
            countries={availableCountries}
          />
          <PulseInfoBox count={activeCount} visible={zoom === MIN_ZOOM} />
          {ambassadors.length > 0 && filteredAmbassadors.length === 0 && (
            <div
              role="status"
              className="pointer-events-none absolute inset-0 z-[500] grid place-items-center px-4"
            >
              <div className="pointer-events-auto max-w-sm rounded-2xl bg-white/95 px-6 py-5 text-center shadow-xl ring-1 ring-black/5 backdrop-blur-sm">
                <p className="text-2xl sm:text-base font-semibold text-wtm-charcoal pb-6">
                  No ambassadors match your filters
                </p>
                <p className="mt-1 text-base sm:text-sm text-wtm-charcoal">
                  Try removing a filter or broadening your search.
                </p>
                <button
                  type="button"
                  onClick={() => setFilters(EMPTY_FILTERS)}
                  className="mt-4 rounded-full bg-wtm-blue px-4 py-2 text-base sm:text-sm font-semibold text-white hover:bg-wtm-blue/90"
                >
                  Clear all filters
                </button>
              </div>
            </div>
          )}
        </>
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
