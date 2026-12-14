import { useEffect, useRef } from "react";
import { latLngBounds } from "leaflet";
import { useMap, useMapEvents } from "react-leaflet";
import type { TileLocation } from "../hooks/useTileLocations";
import type { CustomArea } from "../hooks/useTileDetails";

type FitToLocationsProps = {
  locations: TileLocation[];
  fitSignal: number;
};

type FocusHotspotProps = {
  focusedHotspot: { latitude: number; longitude: number; label: string; radiusMeters?: number } | null;
  focusSignal: number;
  onHandled?: () => void;
};

type FocusAreasProps = {
  focusedAreas: CustomArea[];
  areaFocusSignal: number;
};

export function FitToLocations({ locations, fitSignal }: FitToLocationsProps) {
  const map = useMap();
  const hasInitialFit = useRef(false);
  const lastFitSignal = useRef(fitSignal);

  useEffect(() => {
    if (locations.length === 0) {
      return;
    }

    const shouldRefit = fitSignal !== lastFitSignal.current;
    if (shouldRefit) {
      lastFitSignal.current = fitSignal;
    }

    if (!shouldRefit && hasInitialFit.current) {
      return;
    }

    if (locations.length === 1) {
      const onlyTile = locations[0];
      map.setView([onlyTile.latitude, onlyTile.longitude], 19, { animate: false });
      hasInitialFit.current = true;
      return;
    }

    const bounds: [number, number][] = locations.map((item) => [item.latitude, item.longitude]);
    map.fitBounds(bounds, {
      animate: false,
      maxZoom: 19,
      padding: [28, 28],
    });
    hasInitialFit.current = true;
  }, [fitSignal, locations, map]);

  return null;
}

type MapClickHandlerProps = {
  onMapClick: () => void;
};

export function MapClickHandler({ onMapClick }: MapClickHandlerProps) {
  useMapEvents({
    click: () => {
      onMapClick();
    },
  });
  return null;
}

export function FocusHotspot({ focusedHotspot, focusSignal, onHandled }: FocusHotspotProps) {
  const map = useMap();

  useEffect(() => {
    if (!focusedHotspot) {
      return;
    }

    map.flyTo([focusedHotspot.latitude, focusedHotspot.longitude], Math.max(map.getZoom(), 17), {
      duration: 0.8,
    });
  }, [focusedHotspot, focusSignal, map, onHandled]);

  return null;
}

export function FocusAreas({ focusedAreas, areaFocusSignal }: FocusAreasProps) {
  const map = useMap();

  useEffect(() => {
    if (!focusedAreas.length) {
      return;
    }

    const points: [number, number][] = [];
    for (const area of focusedAreas) {
      for (const point of area.polygon) {
        points.push([point.latitude, point.longitude]);
      }
    }

    if (!points.length) {
      return;
    }

    if (points.length === 1) {
      const [lat, lon] = points[0];
      map.flyTo([lat, lon], Math.max(map.getZoom(), 17), { duration: 0.8 });
      return;
    }

    map.flyToBounds(latLngBounds(points), {
      animate: true,
      duration: 0.8,
      padding: [40, 40],
      maxZoom: 18,
    });
  }, [focusedAreas, areaFocusSignal, map]);

  return null;
}
