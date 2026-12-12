/**
 * Page HTML embarquée dans la WebView : Leaflet + tuiles OpenStreetMap (aucune clé API).
 * Bridge :
 *  - RN → Web : window.__cleannowReceive(message) via injectJavaScript
 *  - Web → RN : window.ReactNativeWebView.postMessage(JSON)
 */
export const LEAFLET_HTML = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
  integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="" />
<style>
  html, body, #map { margin: 0; padding: 0; height: 100%; width: 100%; background: #e8eef3; }
  .cn-pin { display: flex; align-items: center; justify-content: center; border-radius: 50%;
    border: 3px solid #fff; box-shadow: 0 2px 8px rgba(15,23,42,.35); font: 600 15px -apple-system, Roboto, sans-serif; color: #fff; }
  .cn-client { background: #2563EB; width: 34px; height: 34px; }
  .cn-destination { background: #DC2626; width: 34px; height: 34px; }
  .cn-cleaner { background: #0E7C66; width: 34px; height: 34px; }
  .cn-active { background: #F59E0B; width: 40px; height: 40px; }
  .cn-me { background: #2563EB; width: 18px; height: 18px; animation: pulse 2s infinite; }
  @keyframes pulse { 0% { box-shadow: 0 0 0 0 rgba(37,99,235,.5);} 70% { box-shadow: 0 0 0 14px rgba(37,99,235,0);} 100% { box-shadow: 0 0 0 0 rgba(37,99,235,0);} }
  .leaflet-tooltip { font: 600 12px -apple-system, Roboto, sans-serif; }
</style>
</head>
<body>
<div id="map"></div>
<script>
  function send(msg) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(msg));
  }
  window.onerror = function (message) { send({ type: "error", message: String(message) }); };
</script>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
  integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""
  onerror="send({ type: 'error', message: 'leaflet-load-failed' })"></script>
<script>
(function () {
  if (typeof L === "undefined") return;
  var map = L.map("map", { zoomControl: false, attributionControl: true }).setView([43.7009, 7.2683], 13);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap"
  }).addTo(map);

  var markers = {};
  var route = null;
  var lastFitKey = null;
  var selectable = false;

  var GLYPHS = { client: "⌂", destination: "★", cleaner: "✦", active: "✦", me: "" };

  function iconFor(kind, label) {
    var size = kind === "me" ? 18 : (kind === "active" ? 40 : 34);
    var text = label ? String(label).slice(0, 3).toUpperCase() : (GLYPHS[kind] || "");
    return L.divIcon({
      className: "",
      html: '<div class="cn-pin cn-' + kind + '">' + (kind === "me" ? "" : text) + "</div>",
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2]
    });
  }

  function animateTo(marker, lat, lng) {
    var from = marker.getLatLng();
    if (Math.abs(from.lat - lat) < 1e-7 && Math.abs(from.lng - lng) < 1e-7) return;
    var start = null, duration = 1200;
    if (marker._cnAnim) cancelAnimationFrame(marker._cnAnim);
    function step(ts) {
      if (start === null) start = ts;
      var t = Math.min(1, (ts - start) / duration);
      var e = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      marker.setLatLng([from.lat + (lat - from.lat) * e, from.lng + (lng - from.lng) * e]);
      if (t < 1) marker._cnAnim = requestAnimationFrame(step);
    }
    marker._cnAnim = requestAnimationFrame(step);
  }

  function applyState(state) {
    selectable = !!state.selectable;
    var seen = {};
    (state.markers || []).forEach(function (m) {
      seen[m.id] = true;
      var existing = markers[m.id];
      if (existing) {
        if (existing._cnKind !== m.kind || existing._cnLabel !== m.label) {
          existing.setIcon(iconFor(m.kind, m.initials));
          existing._cnKind = m.kind;
          existing._cnLabel = m.label;
        }
        animateTo(existing, m.lat, m.lng);
        if (m.label) existing.setTooltipContent(m.label);
      } else {
        var mk = L.marker([m.lat, m.lng], { icon: iconFor(m.kind, m.initials), zIndexOffset: m.kind === "active" ? 1000 : 0 }).addTo(map);
        mk._cnKind = m.kind;
        mk._cnLabel = m.label;
        if (m.label) mk.bindTooltip(m.label, { direction: "top", offset: [0, -18] });
        mk.on("click", function () { send({ type: "markerPress", id: m.id }); });
        markers[m.id] = mk;
      }
    });
    Object.keys(markers).forEach(function (id) {
      if (!seen[id]) { map.removeLayer(markers[id]); delete markers[id]; }
    });

    if (route) { map.removeLayer(route); route = null; }
    if (state.route && state.route.length > 1) {
      route = L.polyline(state.route.map(function (p) { return [p.lat, p.lng]; }), {
        color: "#0E7C66", weight: 5, opacity: 0.85, dashArray: "10 8"
      }).addTo(map);
    }

    if (state.fitKey && state.fitKey !== lastFitKey) {
      lastFitKey = state.fitKey;
      var pts = (state.markers || []).map(function (m) { return [m.lat, m.lng]; });
      if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [60, 60], maxZoom: 16 });
      else if (pts.length === 1) map.setView(pts[0], state.zoom || 15);
      else if (state.center) map.setView([state.center.lat, state.center.lng], state.zoom || 13);
    }
  }

  window.__cleannowReceive = function (msg) {
    try {
      if (msg.type === "state") applyState(msg);
      else if (msg.type === "flyTo") map.flyTo([msg.lat, msg.lng], msg.zoom || map.getZoom(), { duration: 0.8 });
    } catch (e) { send({ type: "error", message: String(e) }); }
  };

  map.on("click", function (e) {
    if (selectable) send({ type: "press", lat: e.latlng.lat, lng: e.latlng.lng });
  });

  send({ type: "ready" });
})();
</script>
</body>
</html>`;
