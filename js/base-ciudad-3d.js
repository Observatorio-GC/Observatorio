import { tileKeysForBounds } from './ciudad-3d-data.js';

const EMPTY = () => ({ type: 'FeatureCollection', features: [] });
export const MUNICIPAL_BASE = 'Mapa municipal';
export const MUNICIPAL_LAYERS = ['municipal-ground', 'municipal-parcelario', 'municipal-parcelario-borde',
	'municipal-calles', 'municipal-veredas', 'municipal-veredas-borde',
	'street-labels-major', 'street-labels-tertiary', 'street-labels-local'];
const OUTLINE_WIDTH = 0.15 * 96 / 25.4;

export function addMunicipalStyle(style, selected) {
	const visibility = selected ? 'visible' : 'none';
	style.glyphs = 'fonts/glifos/{fontstack}/{range}.pbf';
	style.sources['municipal-surfaces'] = { type: 'geojson', data: EMPTY(), tolerance: 0,
		attribution: 'Observatorio Territorial Godoy Cruz' };
	style.sources['street-names'] = { type: 'geojson', data: EMPTY(),
		attribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">&copy; OpenStreetMap contributors</a>' };
	style.layers.push({ id: 'municipal-ground', type: 'background', layout: { visibility },
		paint: { 'background-color': '#e8e7e2' } });
	[
		['veredas', '#ffffff', '#232323'], ['parcelario', '#dccdb4', '#81796c'], ['calles', '#7d8b8f', null]
	].forEach(([name, color, outline]) => {
		style.layers.push({
			id: `municipal-${name}`, type: 'fill', source: 'municipal-surfaces',
			filter: ['==', ['get', 'surface'], name], layout: { visibility },
			paint: { 'fill-color': color }
		});
		if (outline) style.layers.push({
			id: `municipal-${name}-borde`, type: 'line', source: 'municipal-surfaces',
			filter: ['==', ['get', 'surface'], name === 'veredas' ? 'veredas-borde' : name],
			layout: { visibility, 'line-join': 'bevel' },
			paint: { 'line-color': outline, 'line-width': OUTLINE_WIDTH }
		});
	});
}

export function addStreetLabelStyle(style, selected) {
	const major = ['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'secondary'];
	const groups = [
		['major', 14, ['in', ['get', 'highway'], ['literal', major]]],
		['tertiary', 15, ['==', ['get', 'highway'], 'tertiary']],
		['local', 16, ['!', ['in', ['get', 'highway'], ['literal', [...major, 'tertiary']]]]]
	];
	groups.forEach(([name, minzoom, filter]) => style.layers.push({
		id: `street-labels-${name}`, type: 'symbol', source: 'street-names', minzoom, filter,
		layout: { visibility: selected ? 'visible' : 'none', 'symbol-placement': 'line',
			'text-field': ['get', 'name'], 'text-font': ['Isidora SemiBold'],
			'text-size': 10 * 96 / 72, 'symbol-spacing': 350, 'text-max-angle': 35 },
		paint: { 'text-color': '#ffffff', 'text-halo-color': '#4f5c60', 'text-halo-width': 1 }
	}));
}

export function createMunicipalLoader(view, status, isSelected) {
	let manifest;
	let pendingManifest;
	let version = 0;
	const cache = new Map();

	async function getManifest() {
		if (!pendingManifest) pendingManifest = fetch('data/base-ciudad-3d/manifest.json')
			.then((response) => {
				if (!response.ok) throw new Error(`Índice de base municipal: HTTP ${response.status}`);
				return response.json();
			}).then((data) => {
				if (!data || typeof data !== 'object' || Array.isArray(data) ||
					!Object.entries(data).every(([key, files]) => /^-?\d+_-?\d+$/.test(key) &&
						Array.isArray(files) && files.every((file) => /^(superficie|calles)-\d+\.json$/.test(file)))) {
					throw new Error('El índice de la base municipal no es válido.');
				}
				manifest = data;
				return data;
			}).catch((error) => { pendingManifest = null; throw error; });
		return pendingManifest;
	}

	function getFile(file) {
		if (!cache.has(file)) {
			const request = fetch(`data/base-ciudad-3d/${file}`).then((response) => {
				if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
				return response.json();
			}).then((data) => {
				if (data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
					throw new Error(`Datos inválidos en ${file}.`);
				}
				return data.features;
			}).catch((error) => { if (cache.get(file) === request) cache.delete(file); throw error; });
			cache.set(file, request);
		}
		return cache.get(file);
	}

	async function refresh() {
		const current = ++version;
		if (!isSelected()) return;
		if (view.getZoom() < 14) {
			['municipal-surfaces', 'street-names'].forEach((id) => {
				const source = view.getSource(id);
				if (source) source.setData(EMPTY());
			});
			status.textContent = 'Acercá el mapa para ver la base municipal y las calles.';
			return;
		}
		try {
			const index = manifest || await getManifest();
			if (current !== version || !isSelected()) return;
			const bounds = view.getBounds();
			const keys = tileKeysForBounds([bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()]);
			const files = [...new Set(keys.flatMap((key) => index[key] || []))];
			const chunks = await Promise.all(files.map(getFile));
			if (current !== version || !isSelected()) return;
			const surfaces = [], streets = [];
			chunks.forEach((features, i) => (files[i].startsWith('calles-') ? streets : surfaces).push(...features));
			view.getSource('municipal-surfaces').setData({ type: 'FeatureCollection', features: surfaces });
			view.getSource('street-names').setData({ type: 'FeatureCollection', features: streets });
			status.textContent = '';
			for (const file of cache.keys()) {
				if (cache.size <= Math.max(64, files.length)) break;
				if (!files.includes(file)) cache.delete(file);
			}
		} catch (error) {
			console.error('No se pudo cargar la base municipal:', error);
			if (current === version && isSelected()) {
				status.textContent = 'No se pudo cargar la base municipal. Mové el mapa para reintentar.';
			}
		}
	}

	function clear() {
		version++;
		cache.clear();
		status.textContent = '';
		['municipal-surfaces', 'street-names'].forEach((id) => {
			const source = view.getSource(id);
			if (source) source.setData(EMPTY());
		});
	}
	return { refresh, clear };
}
