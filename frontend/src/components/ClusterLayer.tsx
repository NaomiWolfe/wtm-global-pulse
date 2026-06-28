import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet.markercluster";

import type { Ambassador } from "../types/ambassador";
import { geoToLatLng } from "../lib/coords";

const MARKER_ICON = L.divIcon({
  html: `<svg width="28" height="40" viewBox="0 0 28 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M14 0C6.268 0 0 6.268 0 14c0 10.5 14 26 14 26S28 24.5 28 14C28 6.268 21.732 0 14 0z" fill="var(--color-wtm-blue)"/>
    <circle cx="14" cy="14" r="5.5" fill="white"/>
    <circle cx="14" cy="14" r="3.5" fill="var(--color-wtm-jade)"/>
  </svg>`,
  className: "wtm-marker-icon",
  iconSize: L.point(28, 40),
  iconAnchor: L.point(14, 40),
  popupAnchor: L.point(0, -40),
});

const clusterIcon = (cluster: L.MarkerCluster) => {
  const count = cluster.getChildCount();
  const size = count < 10 ? 20 : count < 100 ? 30 : 50;
  const html = `<div style="width:${size}px;height:${size}px" aria-hidden="true">${count}</div><span class="sr-only">${count} ambassadors in this area</span>`;
  return L.divIcon({
    html,
    className: "wtm-cluster-icon",
    iconSize: L.point(size, size),
  });
};

export interface ClusterLayerProps {
  ambassadors: Ambassador[];
  onSelect: (ambassador: Ambassador, latlng: L.LatLng) => void;
}

export function ClusterLayer({ ambassadors, onSelect }: ClusterLayerProps) {
  const map = useMap();
  const groupRef = useRef<L.MarkerClusterGroup | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (groupRef.current) return;

    const group = L.markerClusterGroup({
      chunkedLoading: true,
      chunkInterval: 50,
      disableClusteringAtZoom: 18,
      spiderfyOnMaxZoom: true,
      removeOutsideVisibleBounds: true,
      iconCreateFunction: clusterIcon,
      singleMarkerMode: true,
      maxClusterRadius: (zoom: number) => (zoom < 4 ? 120 : 80),
    });

    groupRef.current = group;
    map.addLayer(group);

    return () => {
      map.removeLayer(group);
      groupRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    group.clearLayers();

    const markers = ambassadors.map((ambassador) => {
      const latlng = geoToLatLng(ambassador.location.coordinates);
      const label = `${ambassador.name}, ${ambassador.location.city}, ${ambassador.location.country}`;
      const marker = L.marker(latlng, { icon: MARKER_ICON, alt: label, title: label });
      marker.on("click", (e) => {
        onSelectRef.current(ambassador, e.latlng);
      });
      return marker;
    });

    group.addLayers(markers);
  }, [ambassadors]);

  return null;
}
