// Map controls and district data. All displayed values come from the public GeoJSON.
const statusEl = document.getElementById('map-status');
const indicator = document.getElementById('map-indicator');
const districtSelect = document.getElementById('district-select');
const details = document.getElementById('district-details');
const legend = document.getElementById('map-legend');
const note = document.getElementById('map-note');
const reset = document.getElementById('reset-map');
const fields = {
    risk_score: 'Risk index',
    road_density: 'Normalized road density',
    built_pct: 'Normalized built-up land',
    ndvi_inverse: 'Inverted NDVI'
};
const palettes = {
    risk_score: [
        '#ffffb2',
        '#fecc5c',
        '#fd8d3c',
        '#f03b20',
        '#bd0026'
    ],
    road_density: [
        '#eff3ff',
        '#bdd7e7',
        '#6baed6',
        '#3182bd',
        '#08519c'
    ],
    built_pct: [
        '#f2f0f7',
        '#cbc9e2',
        '#9e9ac8',
        '#756bb1',
        '#54278f'
    ],
    ndvi_inverse: [
    '#01461d',
    '#0f8b34',
    '#40a544',
    '#87c27d',
    '#bedab3'
]
};
// PySAL default quadrant coding; significance is the stored local p < 0.05 flag.
const clusters = {
    1: ['High–High', '#b2182b'],
    2: ['Low–High', '#92c5de'],
    3: ['Low–Low', '#2166ac'],
    4: ['High–Low', '#f4a582'],
    0: ['Not significant', '#d1d5db']
};
const valid = v => typeof v === 'number' && Number.isFinite(v);
const fmt = v => valid(v) ? v.toFixed(3) : 'Unavailable';
const clusterKey = p => p.significance === true ? (clusters[p.cluster] ? p.cluster : null) : p.significance === false ? 0 : null;
const districtName = p => `${p.Sub_City} · Woreda ${p.Woreda}`;
function color(p) {
    const key = indicator.value;
    if (key === 'cluster') return clusters[clusterKey(p)]?.[1] || '#9ca3af';
    const v = p[key];
    return valid(v) && v >= 0 && v <= 1 ? palettes[key][Math.min(4, Math.floor(v * 5))] :
        '#9ca3af';
}
function style(feature) {
    return {
        color: '#fff', weight: 1,
        fillColor: color(feature.properties),
        fillOpacity: .82
    };
}
function renderLegend() {
    legend.replaceChildren();
    const items = indicator.value === 'cluster' ? [1, 3, 2, 4, 0].map(k => clusters[k]) :
        palettes[indicator.value].map((c, i) => [
            `${(i * .2).toFixed(1)}–${((i + 1) * .2).toFixed(1)}${i === 4 ? 
                ' inclusive' : ' (upper excluded)'}`, c
        ]);
    items.push(['Unavailable', '#9ca3af']);
    for (const [label, c] of items) {
        const item = document.createElement('span');
        item.className = 'legend-item';
        const swatch = document.createElement('span');
        swatch.className = 'swatch';
        swatch.style.backgroundColor = c;
        item.append(swatch, document.createTextNode(label));
        legend.append(item);
    }
    note.textContent = indicator.value === 'cluster' ? 'Local significance uses the original unadjusted p < 0.05 flag; clusters are exploratory.' : 'Equal-width display intervals on a 0–1 scale; these are not validated risk categories. Higher inverted NDVI means lower vegetation. Normalized road and built-up values are not physical units.';
}
async function init() {
    if (!window.L) { statusEl.textContent = 'Map library unavailable. Check your internet connection.'; return; } const map = L.map('risk-map', { scrollWheelZoom: false }).setView([9.03, 38.74], 11); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map); try {
        const response = await fetch('assets/data/addis_ababa_woreda_public.geojson'); if (!response.ok) throw Error('GeoJSON HTTP ' + response.status); const data = await response.json(); const entries = []; let selected = null; let layer;
        function selectDistrict(entry, zoom = false) { if (selected) layer.resetStyle(selected.layer); selected = entry; districtSelect.value = String(entry.id); entry.layer.setStyle({ color: '#211d4c', weight: 3 }); entry.layer.bringToFront(); const p = entry.layer.feature.properties; const heading = document.createElement('strong'); heading.textContent = districtName(p); const dl = document.createElement('dl'); for (const [key, label] of Object.entries(fields)) { const dt = document.createElement('dt'); dt.textContent = label; const dd = document.createElement('dd'); dd.textContent = fmt(p[key]); dl.append(dt, dd); } const dt = document.createElement('dt'); dt.textContent = 'LISA cluster'; const dd = document.createElement('dd'); dd.textContent = clusters[clusterKey(p)]?.[0] || 'Unavailable'; dl.append(dt, dd); details.replaceChildren(heading, dl); if (zoom) map.fitBounds(entry.layer.getBounds(), { maxZoom: 14, padding: [20, 20] }); }
        layer = L.geoJSON(data, { style, onEachFeature(feature, polygon) { const p = feature.properties; const entry = { id: entries.length, layer: polygon }; entries.push(entry); const tooltip = document.createElement('span'); tooltip.textContent = districtName(p); polygon.bindTooltip(tooltip, { sticky: true }); polygon.on({ mouseover() { polygon.setStyle({ color: '#211d4c', weight: 2 }); }, mouseout() { if (selected !== entry) layer.resetStyle(polygon); }, click() { selectDistrict(entry); } }); } }).addTo(map); const bounds = layer.getBounds(); map.fitBounds(bounds); for (const entry of [...entries].sort((a, b) => districtName(a.layer.feature.properties).localeCompare(districtName(b.layer.feature.properties), undefined, { numeric: true }))) { districtSelect.add(new Option(districtName(entry.layer.feature.properties), String(entry.id))); } indicator.disabled = districtSelect.disabled = reset.disabled = false; statusEl.textContent = `${entries.length} districts loaded`; renderLegend(); indicator.addEventListener('change', () => { layer.setStyle(style); if (selected) selected.layer.setStyle({ color: '#211d4c', weight: 3 }); renderLegend(); }); districtSelect.addEventListener('change', () => { if (districtSelect.value !== '') selectDistrict(entries[Number(districtSelect.value)], true); else { if (selected) layer.resetStyle(selected.layer); selected = null; details.textContent = 'Select a district to view its indicators.'; } }); reset.addEventListener('click', () => { selected = null; indicator.value = 'risk_score'; districtSelect.value = ''; layer.setStyle(style); renderLegend(); details.textContent = 'Select a district to view its indicators.'; map.fitBounds(bounds); });
    } catch (error) { statusEl.textContent = 'District data could not load. Check the GeoJSON path and use a local web server.'; console.error(error); }
}
init();
