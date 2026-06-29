import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, ZoomControl } from "react-leaflet";
import L from "leaflet";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";

import { fetchNearby, searchAmbassadors } from "../../api/client";
import { EMPTY_FILTERS, type AppliedFilters } from "../../lib/filterAmbassadors";
import { useMediaQuery } from "../../lib/useMediaQuery";
import type { Ambassador } from "../../types/ambassador";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import { SpinnerIcon } from "../../ui/icons";

import { AmbassadorDetail } from "../AmbassadorDetail";
import { AmbassadorList } from "../AmbassadorList";
import { ClusterLayer } from "../ClusterLayer";
import { PulseInfoBox } from "../PulseInfoBox";
import { SearchBar } from "../SearchBar";

import { DEFAULT_CENTER, MIN_ZOOM } from "./constants";
import { LoadingScreen } from "./LoadingScreen";
import { MapFocusController } from "./MapFocusController";
import { MapResizer } from "./MapResizer";
import { NearbyFocusController } from "./NearbyFocusController";
import { ZoomTracker } from "./ZoomTracker";
import type { NearbyCoords } from "./types";

const EMPTY_AMBASSADORS: Ambassador[] = [];

export const AmbassadorMap = () => {
  const [filters, setFilters] = useState<AppliedFilters>(EMPTY_FILTERS);
  const [nearby, setNearby] = useState<NearbyCoords | null>(null);
  const [nearbyPending, setNearbyPending] = useState(false);
  const [nearbyError, setNearbyError] = useState<string | null>(null);
  const [selectedAmbassadorId, setSelectedAmbassadorId] = useState<string | null>(null);
  const [dismissedAutoId, setDismissedAutoId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(MIN_ZOOM);

  const isMobile = useMediaQuery("(max-width: 639px)");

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

  const selectedAmbassador = useMemo(
    () => filteredAmbassadors.find((a) => a._id === selectedAmbassadorId) ?? null,
    [filteredAmbassadors, selectedAmbassadorId],
  );

  useEffect(() => {
    if (filteredAmbassadors.length === 1) {
      const id = filteredAmbassadors[0]._id;
      if (id !== dismissedAutoId) {
        setSelectedAmbassadorId(id);
      }
    }
  }, [filteredAmbassadors, dismissedAutoId]);

  useEffect(() => {
    if (
      selectedAmbassadorId &&
      !filteredAmbassadors.some((a) => a._id === selectedAmbassadorId)
    ) {
      setSelectedAmbassadorId(null);
    }
  }, [filteredAmbassadors, selectedAmbassadorId]);

  const prevHasActiveFilterRef = useRef(false);
  useEffect(() => {
    const currentHasFilter =
      filters.q.trim() !== "" ||
      filters.skills.length > 0 ||
      filters.countries.length > 0 ||
      nearby !== null;
    if (prevHasActiveFilterRef.current && !currentHasFilter) {
      setSelectedAmbassadorId(null);
      setDismissedAutoId(null);
    }
    prevHasActiveFilterRef.current = currentHasFilter;
  }, [filters, nearby]);

  const handleSelectAmbassador = (id: string) => {
    setDismissedAutoId(null);
    setSelectedAmbassadorId(id);
  };

  const handleMarkerSelect = (ambassador: Ambassador, _latlng: L.LatLng) => {
    handleSelectAmbassador(ambassador._id);
  };

  const handleCloseDetail = () => {
    const isSingleResult =
      (filters.q.trim() !== "" ||
        filters.skills.length > 0 ||
        filters.countries.length > 0 ||
        nearby !== null) &&
      filteredAmbassadors.length === 1;
    if (isSingleResult) {
      setFilters(EMPTY_FILTERS);
      setNearby(null);
      setNearbyError(null);
      return;
    }
    setSelectedAmbassadorId(null);
  };

  const handleFiltersChange = (next: AppliedFilters) => {
    setNearby(null);
    setNearbyError(null);
    setFilters(next);
  };

  const handleNearMe = () => {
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
  };

  const handleClearNearby = () => {
    setNearby(null);
    setNearbyError(null);
  };

  const handleClearAllFilters = () => {
    setFilters(EMPTY_FILTERS);
    setNearby(null);
    setNearbyError(null);
  };

  const optionsReady = !optionsQuery.isPending && !optionsQuery.isError;
  const hasActiveFilter =
    filters.q.trim() !== "" ||
    filters.skills.length > 0 ||
    filters.countries.length > 0 ||
    nearby !== null;
  const showMobilePanel =
    isMobile &&
    optionsReady &&
    (selectedAmbassador !== null ||
      (hasActiveFilter && filteredAmbassadors.length > 0));
  const showListAside =
    !isMobile && optionsReady && hasActiveFilter && filteredAmbassadors.length > 0;
  const showDetailAside = !isMobile && optionsReady && selectedAmbassador !== null;
  const sidebarLayoutKey = `${showListAside ? "l" : ""}${showDetailAside ? "d" : ""}`;

  return (
    <div className="relative flex h-full w-full overflow-hidden">
      {showListAside && (
        <aside className="hidden h-full w-96 shrink-0 flex-col overflow-hidden border-r border-neutral-200 bg-white pt-20 sm:flex">
          <AmbassadorList
            ambassadors={filteredAmbassadors}
            selectedId={selectedAmbassadorId}
            onSelect={handleSelectAmbassador}
            onClose={handleClearAllFilters}
          />
        </aside>
      )}
      {showDetailAside && selectedAmbassador && (
        <aside className="hidden h-full w-96 shrink-0 overflow-hidden border-r border-neutral-200 bg-white pt-20 sm:block">
          <AmbassadorDetail
            ambassador={selectedAmbassador}
            onClose={handleCloseDetail}
          />
        </aside>
      )}
      <div className="relative flex-1">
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
            onSelect={handleMarkerSelect}
          />
          <ZoomTracker onZoom={setZoom} />
          <MapFocusController
            selectedAmbassador={selectedAmbassador}
            selectedCountries={filters.countries}
            allAmbassadors={allAmbassadors}
          />
          <NearbyFocusController nearby={nearby} />
          <MapResizer trigger={sidebarLayoutKey} />
        </MapContainer>
        {optionsQuery.isPending && <LoadingScreen />}
        {optionsReady && (
          <>
            <PulseInfoBox
              count={allAmbassadors.length}
              visible={zoom === MIN_ZOOM}
            />
            {!resultsQuery.isFetching &&
              hasActiveFilter &&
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
      {optionsReady && (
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
      )}
      {showMobilePanel && (
        <div
          role="region"
          aria-label={selectedAmbassador ? "Ambassador details" : "Search results"}
          className="pointer-events-auto absolute inset-x-0 bottom-0 z-overlay flex max-h-[60vh] flex-col overflow-hidden rounded-t-sheet bg-white shadow-2xl ring-1 ring-black/5"
        >
          {selectedAmbassador ? (
            <AmbassadorDetail
              ambassador={selectedAmbassador}
              onClose={handleCloseDetail}
            />
          ) : (
            <AmbassadorList
              ambassadors={filteredAmbassadors}
              selectedId={null}
              onSelect={handleSelectAmbassador}
              onClose={handleClearAllFilters}
            />
          )}
        </div>
      )}
    </div>
  );
};
