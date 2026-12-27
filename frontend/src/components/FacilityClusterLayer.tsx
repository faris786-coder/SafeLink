import L from "leaflet";
import "leaflet.markercluster";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";
import { escapeHtml } from "../lib/htmlEscape";
import { CATEGORY_COLOR, CATEGORY_GLYPH, createPinIcon } from "../lib/mapPins";
import type { HealthFacility } from "../lib/healthFacilities";

interface Props {
  facilities: HealthFacility[];
  onSelectFacility: (facility: HealthFacility) => void;
}

/** Groups the (often 50-150+ in a dense city) OSM facility pins into
 *  Google-Maps-style numbered clusters that split apart on zoom, instead of
 *  a wall of overlapping pins. SafeLink's own mesh-node pins and "you are
 *  here" stay out of this group - those are few and always meant to be
 *  individually visible. */
export function FacilityClusterLayer({ facilities, onSelectFacility }: Props) {
  const map = useMap();
  const groupRef = useRef<L.MarkerClusterGroup | null>(null);

  useEffect(() => {
    const group = L.markerClusterGroup({ maxClusterRadius: 60, spiderfyOnMaxZoom: true, showCoverageOnHover: false });
    groupRef.current = group;
    map.addLayer(group);
    return () => {
      map.removeLayer(group);
      groupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    group.clearLayers();
    for (const f of facilities) {
      const marker = L.marker([f.lat, f.lng], { icon: createPinIcon(CATEGORY_COLOR[f.category], CATEGORY_GLYPH[f.category]) });
      // f.name is untrusted, crowd-sourced OSM text - must be escaped before
      // going into bindPopup's raw HTML string, same as MeshMap3D's popups.
      marker.bindPopup(`<strong>${escapeHtml(f.name)}</strong><div class="text-xs text-gray-400">From OpenStreetMap - tap pin for full details.</div>`);
      marker.on("click", () => onSelectFacility(f));
      group.addLayer(marker);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilities]);

  return null;
}
