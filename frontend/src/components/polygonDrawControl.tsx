import { memo, useCallback, useEffect, useRef } from "react";
import type { Polygon as LeafletPolygon } from "leaflet";
import { FeatureGroup } from "react-leaflet";
import { EditControl } from "react-leaflet-draw";
import "leaflet-draw/dist/leaflet.draw.css";
import type { AreaPolygonPoint } from "../hooks/useTileDetails";

function toPolygonPoints(layer: LeafletPolygon): AreaPolygonPoint[] {
  const latLngs = layer.getLatLngs();
  const firstRing = Array.isArray(latLngs[0]) ? latLngs[0] : latLngs;
  const points = (firstRing as { lat: number; lng: number }[]).map((item) => ({
    latitude: item.lat,
    longitude: item.lng,
  }));

  if (points.length > 1) {
    const first = points[0];
    const last = points[points.length - 1];
    if (first.latitude === last.latitude && first.longitude === last.longitude) {
      points.pop();
    }
  }

  return points;
}

type PolygonDrawControlProps = {
  onDrawPolygon: (points: AreaPolygonPoint[]) => void | Promise<void>;
};

export const PolygonDrawControl = memo(function PolygonDrawControl({ onDrawPolygon }: PolygonDrawControlProps) {
  const onDrawPolygonRef = useRef(onDrawPolygon);

  useEffect(() => {
    onDrawPolygonRef.current = onDrawPolygon;
  }, [onDrawPolygon]);

  const handleCreated = useCallback((event: { layer: unknown }) => {
    const layer = event.layer;
    if (!layer || typeof layer !== "object" || !("getLatLngs" in layer) || !("remove" in layer)) {
      return;
    }

    const polygonLayer = layer as LeafletPolygon;
    const polygonPoints = toPolygonPoints(polygonLayer);
    polygonLayer.remove();
    void onDrawPolygonRef.current(polygonPoints);
  }, []);

  return (
    <FeatureGroup>
      <EditControl
        position="topright"
        onCreated={handleCreated}
        draw={{
          rectangle: false,
          circle: false,
          marker: false,
          polyline: false,
          circlemarker: false,
        }}
        edit={{
          edit: false,
          remove: false,
        }}
      />
    </FeatureGroup>
  );
});
