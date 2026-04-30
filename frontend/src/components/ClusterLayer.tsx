import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet.markercluster";

import iconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import iconUrl from "leaflet/dist/images/marker-icon.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";

import type { Ambassador } from "../types/ambassador";
import { geoToLatLng } from "../lib/coords";

interface IconDefaultPrototype {
  _getIconUrl?: unknown;
}
delete (L.Icon.Default.prototype as IconDefaultPrototype)._getIconUrl;
L.Icon.Default.mergeOptions({ iconRetinaUrl, iconUrl, shadowUrl });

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
      const marker = L.marker(latlng, { alt: label, title: label });
      marker.on("click", (e) => {
        onSelectRef.current(ambassador, e.latlng);
      });
      return marker;
    });

    group.addLayers(markers);
  }, [ambassadors]);

  return null;
}
