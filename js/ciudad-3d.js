import { mergeTiles, tileKeysForBounds } from './ciudad-3d-data.js';
import { MODELS_3D, withoutCoveredPolygons, createChurchModelLayer, disposeModel, modelIntersectsBounds } from './iglesia-3d.js';
import { MUNICIPAL_BASE, MUNICIPAL_LAYERS, addMunicipalStyle, addStreetLabelStyle, createMunicipalLoader } from './base-ciudad-3d.js';

const bases = {
	'OpenStreetMap': {
		url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
		maxzoom: 19, attribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">&copy; OpenStreetMap contributors</a>'
	},
	'Google Satelital': {
		url: 'https://mt0.google.com/vt/lyrs=s&hl=es&x={x}&y={y}&z={z}',
		maxzoom: 20, attribution: '&copy; Google'
	}
};

const empty = () => ({ type: 'FeatureCollection', features: [] });
const CITY_CENTER = [-68.844306, -32.925132];
export const initial3DZoom = (zoom) => Math.max(16, zoom - 1);
export const return2DZoom = (zoom, openedZoom, previousZoom) =>
	Math.abs(zoom - openedZoom) < 0.001 ? previousZoom : zoom + 1;

function loadScript(src) {
	return new Promise((resolve, reject) => {
		const script = document.createElement('script');
		script.src = src;
		script.onload = resolve;
		script.onerror = () => {
			script.remove();
			reject(new Error(`No se pudo cargar ${src}`));
		};
		document.head.appendChild(script);
	});
}

export function initCity3D(map, baseMaps) {
	const container = document.getElementById('ciudad-3d');
	const status = document.getElementById('ciudad-3d-status');
	const baseStatus = document.getElementById('ciudad-3d-base-status');
	const baseSelect = document.getElementById('ciudad-3d-base');
	const closeButton = document.getElementById('ciudad-3d-close');
	const button = document.getElementById('btn-ciudad-3d');
	const infoPanel = document.getElementById('building-info');
	const infoTitle = document.getElementById('building-info-title');
	const infoContent = document.getElementById('building-info-content');
	const infoClose = document.getElementById('building-info-close');
	let view, availableTiles;
	const tileCache = new Map();
	const modelLayers = new Map();
	const modelErrors = new Map();
	let pendingModels = new Map();
	let runningModels = 0;
	const MAX_CONCURRENT_MODELS = 2;
	let ready = false;
	let active = false;
	let selectedId = null;
	let modelsLoading;
	let modelRefreshTimer;
	let generation = 0;
	let loading;
	let initial2DZoom;
	let initial2DCenter;
	let opened3DZoom;
	let refreshVersion = 0;
	let municipalLoader;

	function selectBase() {
		if (!ready) return;
		Object.keys(bases).forEach((name) => {
			view.setLayoutProperty(`base-${name}`, 'visibility', name === baseSelect.value ? 'visible' : 'none');
		});
		MUNICIPAL_LAYERS.forEach((id) => view.setLayoutProperty(id, 'visibility',
			baseSelect.value === MUNICIPAL_BASE ? 'visible' : 'none'));
		if (baseSelect.value === MUNICIPAL_BASE) municipalLoader.refresh();
		else municipalLoader.clear();
	}

	function modelErrorMessage() {
		return modelErrors.size
			? ` No se pudieron cargar estos modelos: ${Array.from(new Set(modelErrors.values())).join(', ')}. Volvé a 2D y reintentá.`
			: '';
	}

	function showBuildingInfo(model) {
		infoTitle.textContent = model.title || model.name;
		infoContent.replaceChildren();
		if (model.description) {
			const description = document.createElement('p');
			description.textContent = model.description;
			infoContent.appendChild(description);
		}
		const list = document.createElement('dl');
		list.className = 'building-info-list';
		[
			['Estatus', model.status],
			['Inauguración', model.inauguration],
			['Construcción', model.construction],
			['Uso', model.use],
			['Estilo', model.style],
			['Ubicación', model.location]
		].filter(([, value]) => value).forEach(([label, value]) => {
			const row = document.createElement('div');
			const term = document.createElement('dt');
			const detail = document.createElement('dd');
			term.textContent = label;
			detail.textContent = value;
			row.append(term, detail);
			list.appendChild(row);
		});
		if (list.childElementCount) infoContent.appendChild(list);
		infoContent.hidden = !infoContent.childElementCount;
		infoPanel.hidden = false;
	}

	async function loadTile(key) {
		if (!tileCache.has(key)) {
			const request = fetch(`data/ciudad-3d/${key}.json`).then((response) => {
				if (!response.ok) throw new Error(`No se pudo cargar la zona ${key}: HTTP ${response.status}`);
				return response.json();
			}).then((data) => {
				if (data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
					throw new Error(`La zona ${key} no contiene datos válidos.`);
				}
				return data;
			}).catch((error) => {
				if (tileCache.get(key) === request) tileCache.delete(key);
				throw error;
			});
			tileCache.set(key, request);
		}
		return tileCache.get(key);
	}

	async function refresh() {
		if (!active || !ready || !availableTiles) return;
		const version = ++refreshVersion;
		const bounds = view.getBounds();
		if (view.getZoom() < 14) {
			view.getSource('buildings').setData(empty());
			status.textContent = 'Acercá el mapa para ver las edificaciones.';
			status.textContent += modelErrorMessage();
			return;
		}
		const visibleBounds = [
			bounds.getWest() - 0.002, bounds.getSouth() - 0.002,
			bounds.getEast() + 0.002, bounds.getNorth() + 0.002
		];
		const keys = tileKeysForBounds(visibleBounds).filter((key) => availableTiles.has(key));
		status.textContent = 'Cargando edificaciones visibles...';
		try {
			const tiles = await Promise.all(keys.map(loadTile));
			if (!active || version !== refreshVersion) return;
			const features = mergeTiles(tiles, visibleBounds)
				.map((feature) => withoutCoveredPolygons(feature, modelLayers)).filter(Boolean);
			view.getSource('buildings').setData({ type: 'FeatureCollection', features });
			status.textContent = 'Edificaciones existentes según los datos disponibles. Las construcciones sin altura se muestran planas.';
			status.textContent += modelErrorMessage();
			for (const key of tileCache.keys()) {
				if (tileCache.size <= Math.max(16, keys.length)) break;
				if (!keys.includes(key)) tileCache.delete(key);
			}
		} catch (error) {
			console.error('No se pudieron cargar las edificaciones:', error);
			if (active && version === refreshVersion) {
				view.getSource('buildings').setData(empty());
				status.textContent = 'No se pudieron cargar las edificaciones. Revisá la conexión y mové el mapa para reintentar.';
			}
		}
	}

	function scheduleModelRefresh(current) {
		clearTimeout(modelRefreshTimer);
		modelRefreshTimer = setTimeout(() => {
			modelRefreshTimer = null;
			if (active && current === generation) refresh();
		}, 150);
	}

	function loadModels() {
		if (!active || !ready || !view) return;
		const capacity = MAX_CONCURRENT_MODELS - runningModels;
		if (capacity <= 0) return;
		const current = generation;
		const targetView = view;
		const bounds = targetView.getBounds();
		const visibleBounds = [
			bounds.getWest() - 0.001, bounds.getSouth() - 0.001,
			bounds.getEast() + 0.001, bounds.getNorth() + 0.001
		];
		const wanted = MODELS_3D.filter((config) => modelIntersectsBounds(config, visibleBounds) &&
			!modelLayers.has(config.id) && !pendingModels.has(config.id) && !modelErrors.has(config.id))
			.slice(0, capacity);
		if (!wanted.length) return;
		if (!modelsLoading) modelsLoading = (async () => {
			if (!window.THREE) await loadScript('js/threejs/three.min.js');
			if (!window.THREE.GLTFLoader) await loadScript('js/threejs/GLTFLoader.js');
		})().finally(() => { modelsLoading = null; });
		const requests = pendingModels;
		wanted.forEach((config) => {
			runningModels++;
			const job = (async () => {
				let model;
				try {
					await modelsLoading;
					if (!active || current !== generation) return;
					model = await new Promise((resolve, reject) => {
						new THREE.GLTFLoader().load(`data/modelos-3d/${config.id}.glb`,
							(gltf) => resolve(gltf.scene), undefined, reject);
					});
					if (!active || current !== generation) {
						disposeModel(model);
						return;
					}
					const layer = createChurchModelLayer(model, config);
					targetView.addLayer(layer);
					modelLayers.set(config.id, layer);
					modelErrors.delete(config.id);
					scheduleModelRefresh(current);
				} catch (error) {
					if (model) disposeModel(model);
					if (!active || current !== generation) return;
					modelErrors.set(config.id, config.name);
					console.error(`No se pudo cargar el modelo 3D de ${config.name}:`, error);
					scheduleModelRefresh(current);
				}
			})().finally(() => {
				requests.delete(config.id);
				runningModels--;
				if (active && ready) loadModels();
			});
			requests.set(config.id, job);
		});
	}

	function createView() {
		const current = generation;
		const style = {
			version: 8, sources: {}, layers: [],
			light: { anchor: 'map', position: [1.15, 210, 45], intensity: 0.45, color: '#ffffff' }
		};
		const buildingColor = (normal) =>
			['case', ['boolean', ['feature-state', 'selected'], false], '#A94F45', normal];
		addMunicipalStyle(style, baseSelect.value === MUNICIPAL_BASE);
		Object.entries(bases).forEach(([name, base]) => {
			style.sources[name] = { type: 'raster', tiles: [base.url], tileSize: 256,
				maxzoom: base.maxzoom, attribution: base.attribution };
			style.layers.push({ id: `base-${name}`, type: 'raster', source: name,
				layout: { visibility: name === baseSelect.value ? 'visible' : 'none' } });
		});
		style.sources.buildings = { type: 'geojson', data: empty(), maxzoom: 22, buffer: 256, tolerance: 0 };
		style.layers.push(
			{ id: 'flat-buildings', type: 'fill', source: 'buildings', filter: ['==', ['get', 'height'], 0],
				paint: { 'fill-color': buildingColor('#afa79c'), 'fill-opacity': 1 } },
			{ id: 'height-buildings', type: 'fill-extrusion', source: 'buildings',
				filter: ['>', ['get', 'height'], 0], paint: {
					// La luz del volumen oscurece el color frente al relleno plano.
					'fill-extrusion-color': buildingColor('#b7afa3'), 'fill-extrusion-height': ['get', 'height'],
					'fill-extrusion-opacity': 1
				} }
		);
		addStreetLabelStyle(style, baseSelect.value === MUNICIPAL_BASE);
		view = new maplibregl.Map({
			container: 'ciudad-3d-map', style, center: CITY_CENTER,
			zoom: opened3DZoom, pitch: 60, maxPitch: 80, maxZoom: 22, maxTileCacheSize: 32,
			attributionControl: false, locale: {
				'NavigationControl.ZoomIn': 'Acercar',
				'NavigationControl.ZoomOut': 'Alejar',
				'NavigationControl.ResetBearing': 'Orientar hacia el norte'
			}
		});
		view.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), 'top-left');
		view.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
		municipalLoader = createMunicipalLoader(view, baseStatus, () => active && baseSelect.value === MUNICIPAL_BASE);
		view.on('load', () => {
			if (!active || current !== generation) return;
			ready = true;
			selectBase();
			refresh();
			loadModels();
		});
		view.on('moveend', () => {
			refresh();
			loadModels();
			municipalLoader.refresh();
		});
		view.on('error', (event) => {
			console.error('Error en la vista 3D:', event.error);
			status.textContent = 'No se pudo cargar parte de la vista 3D. Revisá la conexión.';
		});
		view.on('click', (event) => {
			if (!ready) return;
			if (selectedId !== null) {
				view.removeFeatureState({ source: 'buildings', id: selectedId }, 'selected');
				selectedId = null;
			}
			const clickedModel = MODELS_3D.find((config) => {
				const layer = modelLayers.get(config.id);
				return layer && layer.pick(event.point);
			});
			if (clickedModel) {
				if (clickedModel.showInfo === false) infoPanel.hidden = true;
				else showBuildingInfo(clickedModel);
				return;
			}
			const [feature] = view.queryRenderedFeatures(event.point, { layers: ['height-buildings', 'flat-buildings'] });
			if (feature && feature.id != null) {
				selectedId = feature.id;
				view.setFeatureState({ source: 'buildings', id: selectedId }, { selected: true });
			}
		});
	}

	async function open() {
		active = true;
		const current = ++generation;
		initial2DZoom = map.getZoom();
		initial2DCenter = map.getCenter();
		opened3DZoom = initial3DZoom(initial2DZoom);
		baseSelect.value = MUNICIPAL_BASE;
		container.hidden = false;
		map.getContainer().setAttribute('inert', '');
		button.setAttribute('aria-pressed', 'true');
		status.textContent = 'Cargando vista 3D y edificaciones...';
		closeButton.focus();
		try {
			if (!loading) {
				loading = Promise.all([
					window.maplibregl ? Promise.resolve() : loadScript('js/maplibre-gl.js'),
					fetch('data/ciudad-3d/manifest.json').then((response) => {
						if (!response.ok) throw new Error(`No se pudo cargar el índice 3D: HTTP ${response.status}`);
						return response.json();
					})
				]).then(([, manifest]) => {
					if (!Array.isArray(manifest.tiles) || !manifest.tiles.every((key) => /^-?\d+_-?\d+$/.test(key))) {
						throw new Error('El índice de edificaciones no es válido.');
					}
					availableTiles = new Set(manifest.tiles);
				}).catch((error) => { loading = null; throw error; });
			}
			await loading;
			if (!active || current !== generation) return;
			if (!view) createView();
			else {
				view.jumpTo({ center: CITY_CENTER, zoom: opened3DZoom,
					pitch: view.getPitch() || 60 });
				view.resize();
				selectBase();
				refresh();
				loadModels();
			}
		} catch (error) {
			console.error('No se pudo iniciar la vista 3D:', error);
			if (active && current === generation) {
				status.textContent = 'No se pudo iniciar la vista 3D. Revisá la conexión y WebGL; volvé a 2D para reintentar.';
			}
		}
	}

	function close() {
		active = false;
		infoPanel.hidden = true;
		generation++;
		refreshVersion++;
		clearTimeout(modelRefreshTimer);
		modelRefreshTimer = null;
		if (municipalLoader) municipalLoader.clear();
		if (view) {
			const center = view.getCenter();
			view.stop();
			const zoom = return2DZoom(view.getZoom(), opened3DZoom, initial2DZoom);
			const unchanged = Math.abs(center.lat - CITY_CENTER[1]) < 0.000001 &&
				Math.abs(center.lng - CITY_CENTER[0]) < 0.000001;
			map.setView(unchanged ? initial2DCenter : [center.lat, center.lng], zoom, { animate: false });
			modelLayers.forEach((layer) => view.removeLayer(layer.id));
			view.remove();
			view = null;
		}
		ready = false;
		selectedId = null;
		modelLayers.clear();
		modelErrors.clear();
		pendingModels = new Map();
		tileCache.clear();
		container.hidden = true;
		map.getContainer().removeAttribute('inert');
		button.setAttribute('aria-pressed', 'false');
		map.invalidateSize();
		button.focus();
	}

	baseSelect.addEventListener('change', () => {
		if (baseMaps[baseSelect.value]) {
			Object.keys(baseMaps).forEach((name) => {
				if (map.hasLayer(baseMaps[name])) map.removeLayer(baseMaps[name]);
			});
			baseMaps[baseSelect.value].addTo(map);
		}
		selectBase();
	});
	closeButton.addEventListener('click', close);
	infoClose.addEventListener('click', () => { infoPanel.hidden = true; });
	button.addEventListener('click', open);
}
