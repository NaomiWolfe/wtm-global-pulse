import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, useMap, ZoomControl } from "react-leaflet";
import L from "leaflet";
import { createRoot, type Root } from "react-dom/client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";

import { fetchNearby, searchAmbassadors } from "../api/client";
import { EMPTY_FILTERS, type AppliedFilters } from "../lib/filterAmbassadors";
import { geoToLatLng } from "../lib/coords";
import type { Ambassador } from "../types/ambassador";
import { ClusterLayer } from "./ClusterLayer";
import { AmbassadorPopup } from "./AmbassadorPopup";
import { PulseInfoBox } from "./PulseInfoBox";
import { SearchBar } from "./SearchBar";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { SpinnerIcon } from "../ui/icons";

const MIN_ZOOM = 2;
const DEFAULT_CENTER: L.LatLngTuple = [20, 0];
const NEARBY_ZOOM = 7;
const EMPTY_AMBASSADORS: Ambassador[] = [];

const LOADING_PHRASES = [
  "Gathering ambassadors around the world…",
  "Connecting Women Techmakers across continents…",
  "Mapping the global community…",
  "Loading your WTM ambassador map…",
];

const LoadingScreen = () => {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      setIdx((i) => (i + 1) % LOADING_PHRASES.length);
    }, 2500);
    return () => clearInterval(id);
  }, []);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-0 z-toast grid place-items-center bg-white/70 px-4 backdrop-blur-sm"
    >
      <Card className="flex max-w-sm flex-col items-center gap-4 px-8 py-6 text-center">
        <SpinnerIcon className="size-10 animate-spin text-wtm-blue" />
        <p className="text-base font-medium text-wtm-charcoal">
          {LOADING_PHRASES[idx]}
        </p>
      </Card>
    </div>
  );
};

/** User coordinates for a "Near me" query. */
interface NearbyCoords {
  lat: number;
  lng: number;
}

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

interface NearbyFocusControllerProps {
  nearby: NearbyCoords | null;
}

function NearbyFocusController({ nearby }: NearbyFocusControllerProps) {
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

export function AmbassadorMap() {
  const [filters, setFilters] = useState<AppliedFilters>(EMPTY_FILTERS);
  const [nearby, setNearby] = useState<NearbyCoords | null>(null);
  const [nearbyPending, setNearbyPending] = useState(false);
  const [nearbyError, setNearbyError] = useState<string | null>(null);

  const optionsQuery = useQuery({
    queryKey: ["search", EMPTY_FILTERS],
    queryFn: () => searchAmbassadors(EMPTY_FILTERS),
    staleTime: Infinity,
  });

  const resultsQuery = useQuery({
    queryKey: nearby ? ["nearby", nearby] : ["search", filters],
    queryFn: () => (nearby ? fetchNearby(nearby) : searchAmbassadors(filters)),
    placeholderData: keepPreviousData,
  });

  const [selected, setSelected] = useState<
    { ambassador: Ambassador; latlng: L.LatLng } | null
  >(null);
  const [dismissedAutoId, setDismissedAutoId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(MIN_ZOOM);

  const allAmbassadors = optionsQuery.data ?? EMPTY_AMBASSADORS;
  const filteredAmbassadors = resultsQuery.data ?? EMPTY_AMBASSADORS;

  const availableSkills = useMemo(() => {
    const set = new Set<string>();
    for (const a of allAmbassadors) for (const s of a.expertise) set.add(s);
    return [...set].sort();
  }, [allAmbassadors]);

  const availableCountries = useMemo(() => {
    const set = new Set<string>();
    for (const a of allAmbassadors) set.add(a.location.country);
    return [...set].sort();
  }, [allAmbassadors]);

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

  function handleFiltersChange(next: AppliedFilters) {
    setNearby(null);
    setNearbyError(null);
    setFilters(next);
  }

  function handleNearMe() {
    if (!navigator.geolocation) {
      setNearbyError("Geolocation isn't supported by your browser.");
      return;
    }
    setNearbyPending(true);
    setNearbyError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setNearbyPending(false);
        setFilters(EMPTY_FILTERS);
        setNearby({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      (error) => {
        setNearbyPending(false);
        setNearbyError(
          error.code === error.PERMISSION_DENIED
            ? "Location permission denied — enable it to find ambassadors near you."
            : "Couldn't determine your location. Please try again.",
        );
      },
      { timeout: 10_000 },
    );
  }

  function handleClearNearby() {
    setNearby(null);
    setNearbyError(null);
  }

  const optionsReady = !optionsQuery.isPending && !optionsQuery.isError;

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
          allAmbassadors={allAmbassadors}
        />
        <NearbyFocusController nearby={nearby} />
      </MapContainer>
      {optionsQuery.isPending && <LoadingScreen />}
      {optionsReady && (
        <>
          <SearchBar
            filters={filters}
            onChange={handleFiltersChange}
            skills={availableSkills}
            countries={availableCountries}
            onNearMe={handleNearMe}
            nearbyActive={nearby !== null}
            nearbyPending={nearbyPending}
            onClearNearby={handleClearNearby}
          />
          <PulseInfoBox
            count={allAmbassadors.length}
            visible={zoom === MIN_ZOOM}
          />
          {!resultsQuery.isFetching &&
            filteredAmbassadors.length === 0 && (
              <div
                role="status"
                className="pointer-events-none absolute inset-0 z-overlay grid place-items-center px-4"
              >
                <Card className="pointer-events-auto max-w-sm px-6 py-5 text-center">
                  <p className="text-lg font-semibold text-wtm-charcoal pb-6">
                    {nearby
                      ? "No ambassadors found near you"
                      : "No ambassadors match your filters"}
                  </p>
                  <p className="mt-1 text-sm text-wtm-charcoal">
                    {nearby
                      ? "Try widening your search area."
                      : "Try removing a filter or broadening your search."}
                  </p>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() =>
                      nearby ? handleClearNearby() : handleFiltersChange(EMPTY_FILTERS)
                    }
                    className="mt-4"
                  >
                    {nearby ? "Clear “Near me”" : "Clear all filters"}
                  </Button>
                </Card>
              </div>
            )}
        </>
      )}
      {!resultsQuery.isPending && resultsQuery.isFetching && (
        <div
          role="status"
          className="pointer-events-none absolute bottom-4 left-1/2 z-toast inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-sm font-medium text-wtm-charcoal shadow-md ring-1 ring-black/5 backdrop-blur-sm"
        >
          <SpinnerIcon className="size-4 animate-spin text-wtm-blue" />
          Updating…
        </div>
      )}
      {(resultsQuery.isError || optionsQuery.isError) && (() => {
        const err = resultsQuery.error ?? optionsQuery.error;
        return (
          <div
            role="alert"
            className="pointer-events-none absolute top-20 left-1/2 z-toast -translate-x-1/2 rounded-full bg-white/95 px-4 py-2 text-sm font-medium shadow-md"
          >
            Couldn't load ambassadors:{" "}
            {err instanceof Error ? err.message : "Unknown error"}
          </div>
        );
      })()}
      {nearbyError && (
        <div
          role="alert"
          className="absolute top-20 left-1/2 z-toast -translate-x-1/2 rounded-full bg-white/95 px-4 py-2 text-sm font-medium text-wtm-charcoal shadow-md"
        >
          {nearbyError}
        </div>
      )}
    </div>
  );
}
