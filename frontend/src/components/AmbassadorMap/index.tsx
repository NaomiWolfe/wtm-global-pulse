import { useMemo, useState } from "react";
import { MapContainer, TileLayer, ZoomControl } from "react-leaflet";
import L from "leaflet";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";

import { fetchNearby, searchAmbassadors } from "../../api/client";
import { EMPTY_FILTERS, type AppliedFilters } from "../../lib/filterAmbassadors";
import { geoToLatLng } from "../../lib/coords";
import type { Ambassador } from "../../types/ambassador";
import { Card } from "../../ui/Card";
import { Button } from "../../ui/Button";
import { SpinnerIcon } from "../../ui/icons";

import { ClusterLayer } from "../ClusterLayer";
import { PulseInfoBox } from "../PulseInfoBox";
import { SearchBar } from "../SearchBar";

import { DEFAULT_CENTER, MIN_ZOOM } from "./constants";
import { LoadingScreen } from "./LoadingScreen";
import { MapFocusController } from "./MapFocusController";
import { NearbyFocusController } from "./NearbyFocusController";
import { PopupController } from "./PopupController";
import { ZoomTracker } from "./ZoomTracker";
import type { NearbyCoords } from "./types";

const EMPTY_AMBASSADORS: Ambassador[] = [];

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
