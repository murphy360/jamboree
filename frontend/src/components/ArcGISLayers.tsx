import { useEffect } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import * as EsriLeaflet from "esri-leaflet";

type ArcGISLayersProps = {
  showNSJRegions?: boolean;
  showSummitLakes?: boolean;
};

const LABEL_KEYS = ["NAME", "Name", "name", "LABEL", "Label", "label", "TITLE", "Title", "title"];

function getFeatureLabel(properties: Record<string, unknown> | undefined): string | null {
  for (const key of LABEL_KEYS) {
    const value = properties?.[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return null;
}

function bindFeatureLabel(layer: L.Layer, properties: Record<string, unknown> | undefined): void {
  if (!(layer instanceof L.Path)) {
    return;
  }
  const label = getFeatureLabel(properties);
  if (!label) {
    return;
  }

  layer.bindTooltip(label, {
    direction: "center",
    className: "map-area-label",
    sticky: false,
    permanent: false,
    opacity: 1,
  });
  layer.on("click", (clickEvent: L.LeafletMouseEvent) => {
    clickEvent.originalEvent?.stopPropagation();
    if (layer.isTooltipOpen()) {
      layer.closeTooltip();
      return;
    }
    layer.openTooltip(clickEvent.latlng);
  });
}

function addToggleableFeatureLayer(map: L.Map, url: string, styleColor: string, fillOpacity: number): L.Layer {
  const featureLayer = EsriLeaflet.featureLayer({
    url,
    style: () => ({
      color: styleColor,
      weight: 2,
      opacity: 0.85,
      fillOpacity,
    }),
  });

  featureLayer.on("createfeature", (event: { layer?: L.Layer; feature?: { properties?: Record<string, unknown> } }) => {
    if (!event.layer) {
      return;
    }
    bindFeatureLabel(event.layer, event.feature?.properties);
  });
  featureLayer.addTo(map);
  return featureLayer;
}

function mountFeatureLayer(map: L.Map, layers: L.Layer[], url: string, color: string, fillOpacity: number, label: string): void {
  try {
    layers.push(addToggleableFeatureLayer(map, url, color, fillOpacity));
  } catch (error) {
    console.error(`Failed to load ${label}:`, error);
  }
}

function mountArcGisLayers(map: L.Map, showNSJRegions: boolean, showSummitLakes: boolean): () => void {
  const layers: L.Layer[] = [];
  if (showNSJRegions) {
    mountFeatureLayer(
      map,
      layers,
      "https://services1.arcgis.com/RpUtm89cWZfyYWZf/ArcGIS/rest/services/NSJ_General_Regions/FeatureServer/0",
      "#0078D4",
      0.1,
      "NSJ_General_Regions",
    );
  }
  if (showSummitLakes) {
    mountFeatureLayer(
      map,
      layers,
      "https://services1.arcgis.com/RpUtm89cWZfyYWZf/arcgis/rest/services/Summit_Lakes/FeatureServer/0",
      "#14b8a6",
      0.08,
      "Summit_Lakes",
    );
  }

  return () => {
    layers.forEach((layer) => {
      if (map.hasLayer(layer)) {
        map.removeLayer(layer);
      }
    });
  };
}

export function ArcGISLayers({
  showNSJRegions = true,
  showSummitLakes = true,
}: ArcGISLayersProps) {
  const map = useMap();

  useEffect(
    () => mountArcGisLayers(map, showNSJRegions, showSummitLakes),
    [map, showNSJRegions, showSummitLakes],
  );

  return null;
}
