import { LEAFLET_CSS, LEAFLET_JS } from "./leafletSource";

/**
 * Page affichée dans la WebView (mobile) ou l'iframe (web) : Leaflet embarqué et tuiles OpenStreetMap, sans clé API.
 *  - application → page : window.__cleannowReceive(message)
 *  - page → application : window.ReactNativeWebView.postMessage(JSON)
 */
const STYLE = `
html, body, #map { margin: 0; height: 100%; }
#map { background: #E3E3DC; font-family: -apple-system, Roboto, sans-serif; }
.dark #map { background: #171A30; }
.dark .leaflet-tile-pane { filter: invert(1) hue-rotate(185deg) brightness(.85) contrast(.85) saturate(.6); }
.leaflet-control-attribution { font-size: 10px; }
.dark .leaflet-control-attribution { background: rgba(15,17,34,.7); color: #A9ACC6; }
.dark .leaflet-control-attribution a { color: #AAB3FF; }
.pin { position: relative; display: flex; align-items: center; justify-content: center; box-sizing: border-box; border-radius: 99px;
  font-weight: 700; font-size: 13px; white-space: nowrap; box-shadow: 0 2px 6px rgba(20,22,43,.3); }
.pin svg { width: 20px; height: 20px; }
.cleaner { width: 38px; height: 38px; background: #fff; color: #2536C4; border: 2px solid #2536C4; }
.selected { width: 46px; height: 46px; background: #2536C4; color: #fff; border: 4px solid #FFC931; font-size: 15px; }
.live { width: 46px; height: 46px; background: #2536C4; color: #fff; border: 3px solid #fff; font-size: 15px; }
.live::before { content: ""; position: absolute; inset: 0; border-radius: 99px; background: #2536C4; z-index: -1; animation: halo 2s ease-out infinite; }
.home { width: 42px; height: 42px; background: #14162B; color: #fff; border: 3px solid #fff; }
.request { min-width: 56px; height: 34px; padding: 0 10px; background: #FFC931; color: #2A1F00; border: 2px solid #fff; font-size: 14px; }
.request::after { content: ""; position: absolute; bottom: -8px; left: 50%; margin-left: -6px; border: 6px solid transparent; border-bottom: 0; border-top-color: #FFC931; }
.me { width: 20px; height: 20px; background: #2536C4; border: 4px solid #fff; }
@keyframes halo { from { transform: scale(1); opacity: .45; } to { transform: scale(2.1); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .live::before { animation: none; } }
.leaflet-tooltip { font: 600 13px -apple-system, Roboto, sans-serif; border-radius: 8px; color: #14162B; }
`;

const SCRIPT = `
(function () {
  var map = L.map("map", { zoomControl: false, zoomSnap: 0.25 }).setView([43.7009, 7.2683], 13);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(map);

  var HOME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></svg>';
  var SIZE = { cleaner: 38, selected: 46, live: 46, home: 42, me: 20 };
  var LAYER = { home: 100, selected: 500, live: 1000 };
  var markers = {}, route = null, circle = null, fitted = null, view = null, framed = false, selectable = false;

  function icon(m) {
    var pin = document.createElement("div");
    pin.className = "pin " + m.kind;
    if (m.kind === "home") pin.innerHTML = HOME;
    else pin.textContent = m.text || "";
    var size = SIZE[m.kind];
    return size
      ? L.divIcon({ className: "", html: pin, iconSize: [size, size], iconAnchor: [size / 2, size / 2] })
      : L.divIcon({ className: "", html: pin, iconSize: null, iconAnchor: [28, 44] });
  }

  function text(value) {
    var span = document.createElement("span");
    span.textContent = value;
    return span;
  }

  function place(marker, lat, lng) {
    marker.setLatLng([lat, lng]);
    if (marker.cnLive && route) route.setLatLngs([[lat, lng], route.getLatLngs()[1]]);
  }

  // Glisse d'une position GPS à la suivante au lieu de sauter.
  function glide(marker, lat, lng) {
    var from = marker.getLatLng(), start = null;
    cancelAnimationFrame(marker.cnFrame);
    if (Math.abs(from.lat - lat) < 1e-7 && Math.abs(from.lng - lng) < 1e-7) return;
    function step(now) {
      if (start === null) start = now;
      var t = Math.min(1, (now - start) / 1500);
      place(marker, from.lat + (lat - from.lat) * t, from.lng + (lng - from.lng) * t);
      if (t < 1) marker.cnFrame = requestAnimationFrame(step);
    }
    marker.cnFrame = requestAnimationFrame(step);
  }

  function setMarkers(list) {
    var seen = {};
    list.forEach(function (m) {
      seen[m.id] = true;
      var look = [m.kind, m.text, m.label].join("|"), marker = markers[m.id];
      if (!marker) {
        marker = markers[m.id] = L.marker([m.lat, m.lng], { icon: icon(m), keyboard: false }).addTo(map);
        marker.on("click", function () { send({ type: "markerPress", id: m.id }); });
      } else {
        if (marker.cnLook !== look) marker.setIcon(icon(m));
        // La position d'un marqueur mobile ne vient que des messages « move ».
        if (!marker.cnLive) glide(marker, m.lat, m.lng);
      }
      if (marker.cnLook !== look) {
        marker.setZIndexOffset(LAYER[m.kind] || 0);
        marker.unbindTooltip();
        if (m.label) marker.bindTooltip(text(m.label), { direction: "top", offset: [0, -20] });
      }
      marker.cnLook = look;
    });
    Object.keys(markers).forEach(function (id) {
      if (seen[id]) return;
      cancelAnimationFrame(markers[id].cnFrame);
      map.removeLayer(markers[id]);
      delete markers[id];
    });
  }

  function fit() {
    // Leaflet ignore un recadrage demandé pendant une animation de zoom : on attend sa fin.
    if (map._animatingZoom) { map.once("zoomend", fit); return; }
    var options = { padding: [44, 44], maxZoom: 16, animate: framed };
    var points = view.markers.map(function (m) { return markers[m.id] ? markers[m.id].getLatLng() : [m.lat, m.lng]; });
    if (circle) map.fitBounds(circle.getBounds(), { padding: [8, 8], animate: framed });
    else if (points.length > 1) map.fitBounds(points, options);
    else if (points.length === 1) map.setView(points[0], 15, options);
    else if (view.center) map.setView([view.center.lat, view.center.lng], 14, options);
    else return;
    framed = true;
  }

  function setState(s) {
    document.documentElement.classList.toggle("dark", s.dark);
    selectable = s.selectable;
    setMarkers(s.markers);
    if (circle) map.removeLayer(circle);
    circle = s.circle && L.circle([s.circle.center.lat, s.circle.center.lng], {
      radius: s.circle.radiusKm * 1000, color: s.dark ? "#AAB3FF" : "#2536C4", weight: 2, fillOpacity: 0.08, interactive: false
    }).addTo(map);
    if (route) map.removeLayer(route);
    route = s.route && L.polyline(s.route.map(function (p) { return [p.lat, p.lng]; }), {
      color: s.dark ? "#AAB3FF" : "#2536C4", weight: 5, dashArray: "2 11", lineCap: "round", interactive: false
    }).addTo(map);
    Object.keys(markers).forEach(function (id) {
      var at = markers[id].getLatLng();
      if (markers[id].cnLive) place(markers[id], at.lat, at.lng);
    });
    if (s.fitKey === fitted) return;
    fitted = s.fitKey;
    view = s;
    fit();
  }

  window.__cleannowReceive = function (msg) {
    try {
      if (msg.type === "state") setState(msg);
      else if (msg.type === "move" && markers[msg.id]) {
        markers[msg.id].cnLive = true;
        glide(markers[msg.id], msg.lat, msg.lng);
      }
    } catch (e) { send({ type: "error", message: String(e) }); }
  };
  map.on("click", function (e) { if (selectable) send({ type: "press", lat: e.latlng.lat, lng: e.latlng.lng }); });
  new ResizeObserver(function () { map.invalidateSize(); }).observe(document.getElementById("map"));
  send({ type: "ready" });
})();
`;

/** `bridge` définit la fonction globale `send(message)`, propre à chaque plateforme. */
export function mapHtml(bridge: string): string {
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<style>${LEAFLET_CSS}${STYLE}</style></head>
<body><div id="map"></div>
<script>${bridge} window.onerror = function (message) { send({ type: "error", message: String(message) }); };</script>
<script>${LEAFLET_JS}</script>
<script>${SCRIPT}</script></body></html>`;
}
