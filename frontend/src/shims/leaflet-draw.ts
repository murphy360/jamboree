import L from "leaflet";

// leaflet-draw 1.0.4 ships a browser IIFE. It mutates the global Leaflet
// object and does not provide an ESM default export, so Rolldown rejects
// `import Draw from "leaflet-draw"` inside react-leaflet-draw.
type LeafletWithDraw = typeof L & { Draw?: unknown };

const leafletGlobal = globalThis as typeof globalThis & { L?: typeof L };
leafletGlobal.L = L;

await import("leaflet-draw/dist/leaflet.draw.js");

const drawApi = (L as LeafletWithDraw).Draw;
export default drawApi;
