import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { initCity3D, initial3DZoom, return2DZoom } from '../js/ciudad-3d.js';
import { buildTiles, mergeTiles, tileKeysForBounds } from '../js/ciudad-3d-data.js';
import { CHURCH_ORIGIN, MODELS_3D, containsPoint, coveredByLoadedModel, createChurchModelLayer, disposeModel, modelIntersectsBounds, outlinePlazaMonument, withoutCoveredPolygons } from '../js/iglesia-3d.js';
import { addMunicipalStyle, addStreetLabelStyle, createMunicipalLoader } from '../js/base-ciudad-3d.js';

const square = (west, south, east, north, height) => ({
	type: 'Feature',
	properties: { altura_m: height },
	geometry: { type: 'Polygon', coordinates: [[
		[west, south], [east, south], [east, north], [west, north], [west, south]
	]] }
});

test('los edificios que cruzan zonas conservan su altura y no se duplican al unirlas', () => {
	const tiles = buildTiles({ features: [
		square(-69.02, -33.02, -68.99, -32.99, 12),
		square(-68.8, -32.8, -68.79, -32.79, 3)
	] });
	const keys = tileKeysForBounds([-69.03, -33.03, -68.98, -32.98]);
	const result = mergeTiles(keys.filter((key) => tiles.has(key)).map((key) => ({ features: tiles.get(key) })));
	assert.equal(result.length, 1);
	assert.equal(result[0].properties.height, 12);
});

test('las alturas ausentes o inválidas quedan planas', () => {
	const tiles = buildTiles({ features: [
		square(-69, -33, -68.999, -32.999, null),
		square(-69, -33, -68.999, -32.999, -3),
		square(-69, -33, -68.999, -32.999, '12'),
		{ geometry: null, properties: {} }
	] });
	assert.deepEqual(mergeTiles(Array.from(tiles.values(), (features) => ({ features })))
		.map((f) => f.properties.height), [0, 0, 0]);
});

test('solo se dibujan las geometrías que intersectan el área visible', () => {
	const tiles = buildTiles({ features: [
		square(-69, -33, -68.999, -32.999, 3),
		square(-68.998, -33, -68.997, -32.999, 6)
	] });
	const features = mergeTiles(Array.from(tiles.values(), (items) => ({ features: items })),
		[-69.001, -33.001, -68.9985, -32.998]);
	assert.deepEqual(features.map((feature) => feature.properties.height), [3]);
});

test('la vista 3D se acerca para mostrar edificios y respeta un zoom ya cercano', () => {
	assert.equal(initial3DZoom(13), 16);
	assert.equal(initial3DZoom(18), 17);
});

test('al volver a 2D conserva el zoom anterior si no se cambió la escala 3D', () => {
	assert.equal(return2DZoom(16, 16, 13), 13);
	assert.equal(return2DZoom(17, 16, 13), 18);
});

test('la base municipal presenta etiquetas progresivas y mantiene la atribución', () => {
	const style = { sources: {}, layers: [] };
	addMunicipalStyle(style, true);
	addStreetLabelStyle(style, true);
	assert.match(style.sources['street-names'].attribution, /OpenStreetMap/);
	assert.match(style.sources['municipal-surfaces'].attribution, /Observatorio Territorial Godoy Cruz/);
	assert.deepEqual(style.layers.filter((layer) => layer.type === 'symbol').map((layer) => layer.minzoom), [14, 15, 16]);
	assert.equal(style.layers.find((layer) => layer.id === 'municipal-ground').layout.visibility, 'visible');
	assert.ok(style.layers.findIndex((layer) => layer.id === 'municipal-veredas') <
		style.layers.findIndex((layer) => layer.id === 'municipal-parcelario'));
	for (const [id, color] of [['municipal-parcelario-borde', '#81796c'], ['municipal-veredas-borde', '#232323']]) {
		const layer = style.layers.find((item) => item.id === id);
		assert.equal(layer.paint['line-color'], color);
		assert.equal(layer.paint['line-width'], 0.15 * 96 / 25.4);
		assert.equal(layer.layout['line-join'], 'bevel');
	}
	assert.equal(style.layers.find((layer) => layer.id === 'municipal-calles').paint['fill-color'], '#7d8b8f');
	assert.equal(style.layers.find((layer) => layer.id === 'street-labels-major').paint['text-color'], '#ffffff');
	assert.ok(style.layers.filter((layer) => layer.id.startsWith('street-labels-'))
		.every((layer) => !layer.paint['text-halo-width']));
	assert.deepEqual(style.layers.find((layer) => layer.id === 'street-labels-major').layout['text-font'], ['Isidora SemiBold']);
	assert.equal(style.glyphs, 'fonts/glifos/{fontstack}/{range}.pbf');
});

test('la fuente de las etiquetas incluye un paquete local para los nombres actuales', async () => {
	const glyphs = await readFile(new URL('../fonts/glifos/Isidora%20SemiBold/0-255.pbf', import.meta.url));
	assert.ok(glyphs.includes(Buffer.from('Isidora SemiBold')));
	assert.ok(glyphs.length > 1000);
});

test('la zona de la plaza dispone de las tres superficies y nombres georreferenciados', async () => {
	const root = new URL('../data/base-ciudad-3d/', import.meta.url);
	const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));
	const key = tileKeysForBounds([-68.844306, -32.925132, -68.844306, -32.925132])[0];
	const files = manifest[key];
	assert.ok(files.length);
	const chunks = await Promise.all(files.map(async (file) =>
		JSON.parse(await readFile(new URL(file, root), 'utf8'))));
	const features = chunks.flatMap((chunk) => chunk.features);
	assert.deepEqual(new Set(features.map((f) => f.properties.surface).filter((kind) =>
		kind && kind !== 'veredas-borde')),
		new Set(['calles', 'veredas', 'parcelario']));
	const parcels = features.filter((feature) => feature.properties.surface === 'parcelario');
	assert.ok(parcels.length > 100, 'las parcelas deben conservarse individualmente');
	assert.equal(new Set(parcels.map((feature) => feature.id)).size, parcels.length);
	const edges = new Map();
	let sharedEdge = false;
	function checkGeometry(geometry, id) {
		if (geometry.type === 'GeometryCollection') {
			geometry.geometries.forEach((part) => checkGeometry(part, id));
			return;
		}
		const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] :
			geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
		polygons.forEach((polygon) => polygon.forEach((ring) => {
			for (let i = 1; i < ring.length; i++) {
				const edge = [JSON.stringify(ring[i - 1]), JSON.stringify(ring[i])].sort().join('|');
				if (edges.has(edge) && edges.get(edge) !== id) sharedEdge = true;
				else edges.set(edge, id);
			}
		}));
	}
	parcels.forEach((parcel) => checkGeometry(parcel.geometry, parcel.id));
	assert.equal(sharedEdge, true, 'las parcelas vecinas deben conservar sus límites compartidos');
	assert.ok(features.some((feature) => feature.properties.surface === 'veredas-borde' &&
		['LineString', 'MultiLineString'].includes(feature.geometry.type)));
	assert.ok(features.some((f) => f.properties.name && f.geometry.type.includes('LineString')));
});

test('el parcelario completo cubre el norte y mantiene parcelas individuales por zona', async () => {
	const root = new URL('../data/base-ciudad-3d/', import.meta.url);
	const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));
	const north = [-68.84088263, -32.90432414];
	const northFiles = manifest[tileKeysForBounds([...north, ...north])[0]];
	const centerFiles = manifest[tileKeysForBounds([-68.844306, -32.925132, -68.844306, -32.925132])[0]];
	assert.ok(northFiles?.length);
	assert.ok(northFiles.some((file) => !centerFiles.includes(file)), 'el norte debe tener archivos propios');
	const chunks = await Promise.all(northFiles.map(async (file) =>
		JSON.parse(await readFile(new URL(file, root), 'utf8'))));
	const parcels = chunks.flatMap((chunk) => chunk.features)
		.filter((feature) => feature.properties.surface === 'parcelario');
	assert.ok(parcels.length > 100);
	assert.equal(new Set(parcels.map((parcel) => parcel.id)).size, parcels.length);
	assert.ok(parcels.every((parcel) => Object.keys(parcel.properties).join() === 'surface'));
	assert.ok(parcels.some((parcel) => containsPoint(parcel.geometry, north)), 'falta una parcela al norte del corte anterior');
});

test('la capa de calles cubre los tramos centrales ausentes en la exportación recortada', async () => {
	const root = new URL('../data/base-ciudad-3d/', import.meta.url);
	const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));
	for (const point of [[-68.8431955, -32.92383715], [-68.84346405, -32.92352515], [-68.84216045, -32.922895]]) {
		const files = manifest[tileKeysForBounds([...point, ...point])[0]];
		assert.ok(files?.length);
		const chunks = await Promise.all(files.map(async (file) =>
			JSON.parse(await readFile(new URL(file, root), 'utf8'))));
		const streets = chunks.flatMap((chunk) => chunk.features)
			.filter((feature) => feature.properties.surface === 'calles');
		assert.ok(streets.some((street) => containsPoint(street.geometry, point)), `falta la calle en ${point}`);
	}
});

test('la base municipal carga solo las zonas visibles y descarta respuestas obsoletas', async (t) => {
	const originalFetch = globalThis.fetch;
	t.after(() => { globalThis.fetch = originalFetch; });
	const pending = [];
	const loaded = new Map();
	let west = -68.845;
	let selected = true;
	globalThis.fetch = (url) => {
		if (url.endsWith('manifest.json')) return Promise.resolve({ ok: true, json: async () => ({
			'-6885_-3293': ['superficie-1.json'], '-6884_-3293': ['calles-2.json']
		}) });
		return new Promise((resolve) => pending.push({ url, resolve }));
	};
	const view = {
		getZoom: () => 16,
		getBounds: () => ({ getWest: () => west, getEast: () => west,
			getSouth: () => -32.925, getNorth: () => -32.925 }),
		getSource: (id) => ({ setData: (data) => loaded.set(id, data) })
	};
	const status = { textContent: '' };
	const loader = createMunicipalLoader(view, status, () => selected);
	const first = loader.refresh();
	await new Promise(setImmediate);
	assert.match(pending[0].url, /superficie-1/);
	west = -68.835;
	const second = loader.refresh();
	await new Promise(setImmediate);
	assert.match(pending[1].url, /calles-2/);
	pending[1].resolve({ ok: true, json: async () => ({ type: 'FeatureCollection', features: [{ id: 2 }] }) });
	await second;
	pending[0].resolve({ ok: true, json: async () => ({ type: 'FeatureCollection', features: [{ id: 1 }] }) });
	await first;
	assert.deepEqual(loaded.get('street-names').features, [{ id: 2 }]);
	assert.deepEqual(loaded.get('municipal-surfaces').features, []);
	selected = false;
	loader.clear();
});

test('cerrar la base antes de que estén disponibles sus fuentes no produce errores', () => {
	const loader = createMunicipalLoader({ getSource: () => undefined }, { textContent: '' }, () => false);
	assert.doesNotThrow(() => loader.clear());
});

test('identifica el edificio que contiene el modelo sin excluir polígonos vecinos o huecos', () => {
	const [x, y] = CHURCH_ORIGIN;
	const ring = (radius) => [
		[x - radius, y - radius], [x + radius, y - radius],
		[x + radius, y + radius], [x - radius, y + radius], [x - radius, y - radius]
	];
	assert.equal(containsPoint({ type: 'Polygon', coordinates: [ring(0.001)] }, CHURCH_ORIGIN), true);
	assert.equal(containsPoint({ type: 'Polygon', coordinates: [ring(0.001), ring(0.0001)] }, CHURCH_ORIGIN), false);
	assert.equal(containsPoint({ type: 'MultiPolygon', coordinates: [[ring(0.001)]] }, CHURCH_ORIGIN), true);
	assert.equal(containsPoint({ type: 'Polygon', coordinates: [ring(0.001)] }, [x + 0.002, y]), false);
});

test('el punto de la iglesia coincide con un único edificio del parcelario publicado', async () => {
	const key = tileKeysForBounds([...CHURCH_ORIGIN, ...CHURCH_ORIGIN])[0];
	const tile = JSON.parse(await readFile(new URL(`../data/ciudad-3d/${key}.json`, import.meta.url), 'utf8'));
	const matching = tile.features.filter((feature) => containsPoint(feature.geometry, CHURCH_ORIGIN));
	assert.equal(matching.length, 1);
});

test('cada modelo oculta solamente su edificio cuando se carga correctamente', async () => {
	for (const model of MODELS_3D) {
		for (const point of model.footprints || [model.footprint || model.origin]) {
			const key = tileKeysForBounds([...point, ...point])[0];
			const tile = JSON.parse(await readFile(new URL(`../data/ciudad-3d/${key}.json`, import.meta.url), 'utf8'));
			const matches = tile.features.filter((feature) => containsPoint(feature.geometry, point));
			assert.equal(matches.length, 1, model.name);
			assert.equal(coveredByLoadedModel(matches[0].geometry, new Map()), false, model.name);
			const loaded = new Map([model.id, ...(model.requiresModels || [])].map((id) => [id, {}]));
			assert.equal(coveredByLoadedModel(matches[0].geometry, loaded), true, model.name);
		}
	}
});

test('el parcelario compartido permanece visible hasta cargar ambas piezas de la bodega', () => {
	const model = MODELS_3D.find((item) => item.id === 'ex-bodega-tomba-8');
	const [x, y] = model.footprints[0];
	const geometry = square(x - 0.00001, y - 0.00001, x + 0.00001, y + 0.00001, 3).geometry;
	assert.equal(coveredByLoadedModel(geometry, new Map([['ex-bodega-tomba-8', {}]])), false);
	assert.equal(coveredByLoadedModel(geometry, new Map([['ex-bodega-tomba-7', {}]])), false);
	assert.equal(coveredByLoadedModel(geometry,
		new Map([['ex-bodega-tomba-7', {}], ['ex-bodega-tomba-8', {}]])), true);
});

test('oculta las partes superpuestas sin modificar las geometrías originales ni las vecinas', () => {
	const [x, y] = MODELS_3D.find((model) => model.id === 'iglesia').footprints[0];
	const covered = square(x - 0.00001, y - 0.00001, x + 0.00001, y + 0.00001, 3).geometry.coordinates;
	const neighbor = square(x + 0.001, y + 0.001, x + 0.002, y + 0.002, 3).geometry.coordinates;
	const feature = {
		type: 'Feature', properties: { height: 3 },
		bbox: [x - 0.00001, y - 0.00001, x + 0.002, y + 0.002],
		geometry: { type: 'MultiPolygon', coordinates: [covered, neighbor] }
	};
	const loaded = new Map([['iglesia', {}]]);
	assert.equal(withoutCoveredPolygons(feature, new Map()), feature);
	const filtered = withoutCoveredPolygons(feature, loaded);
	assert.deepEqual(filtered.geometry.coordinates, [neighbor]);
	assert.equal(feature.geometry.coordinates.length, 2);
	assert.equal(withoutCoveredPolygons({ ...feature, geometry: { type: 'Polygon', coordinates: covered } }, loaded), null);
});

test('carga modelos por zona considerando sus huellas, incluso cuando el origen queda fuera', () => {
	const arizu = MODELS_3D.find((model) => model.id === 'arizu');
	assert.equal(modelIntersectsBounds(arizu, [-68.844, -32.9102, -68.8439, -32.9101]), true);
	assert.equal(modelIntersectsBounds(arizu, [-68.845, -32.927, -68.843, -32.925]), false);
	const model = { origin: [0, 0], footprints: [[2, 2]] };
	assert.equal(modelIntersectsBounds(model, [0.9, 0.9, 1.1, 1.1]), true);
	const park = MODELS_3D.find((item) => item.id === 'parque-pescarmona');
	assert.equal(modelIntersectsBounds(park, [-68.84089, -32.9232, -68.84087, -32.9231]), true);
	assert.equal(modelIntersectsBounds(park, [-68.8407, -32.9232, -68.8406, -32.9231]), false);
	const plaza = MODELS_3D.find((item) => item.id === 'plaza-godoy-cruz');
	assert.equal(modelIntersectsBounds(plaza, [-68.845, -32.9257, -68.8449, -32.9256]), true);
	assert.equal(modelIntersectsBounds(plaza, [-68.846, -32.926, -68.8455, -32.9259]), false);
	assert.equal(coveredByLoadedModel(square(-68.845, -32.926, -68.843, -32.924, 3).geometry,
		new Map([[plaza.id, {}]])), false);
});

test('libera geometrías, materiales y texturas compartidas una sola vez', () => {
	const calls = [];
	const texture = { isTexture: true, dispose: () => calls.push('texture') };
	const material = { map: texture, normalMap: texture, dispose: () => calls.push('material') };
	const geometry = { dispose: () => calls.push('geometry') };
	disposeModel({ traverse(callback) {
		callback({ geometry, material });
		callback({ geometry, material: [material, material] });
	} });
	assert.deepEqual(calls, ['material', 'texture', 'geometry']);
});

test('el contorno se limita a las piezas del monumento y reutiliza su geometría', (t) => {
	const oldThree = globalThis.THREE;
	t.after(() => { if (oldThree === undefined) delete globalThis.THREE; else globalThis.THREE = oldThree; });
	globalThis.THREE = {
		BackSide: 'back',
		ShaderMaterial: class { constructor(options) { Object.assign(this, options); } },
		Mesh: class { constructor(geometry, material) { this.geometry = geometry; this.material = material; } }
	};
	const part = (name) => ({ name, isMesh: true, geometry: {}, children: [], add(child) { this.children.push(child); } });
	const base = part('01_base_zocalo');
	const figure = part('12_figura_cabeza');
	const plaza = part('Plaza central');
	outlinePlazaMonument({ traverse(fn) { [base, figure, plaza].forEach(fn); } });
	assert.equal(plaza.children.length, 0);
	assert.equal(base.children[0].geometry, base.geometry);
	assert.equal(figure.children[0].geometry, figure.geometry);
	assert.equal(base.children[0].material, figure.children[0].material);
	assert.equal(base.children[0].material.side, 'back');
	assert.ok(base.children[0].renderOrder > 0);
});

test('cerrar y reabrir descarta y libera los modelos que terminan de cargar tarde', async (t) => {
	const previous = {
		window: globalThis.window, document: globalThis.document, fetch: globalThis.fetch,
		THREE: globalThis.THREE, maplibregl: globalThis.maplibregl
	};
	t.after(() => {
		Object.entries(previous).forEach(([key, value]) => {
			if (value === undefined) delete globalThis[key]; else globalThis[key] = value;
		});
	});
	const elements = new Map();
	function element(id) {
		if (!elements.has(id)) elements.set(id, {
			hidden: true, value: '', listeners: {},
			addEventListener(name, callback) { this.listeners[name] = callback; },
			setAttribute() {}, removeAttribute() {}, focus() {}
		});
		return elements.get(id);
	}
	globalThis.document = {
		getElementById: element,
		createElement: () => ({
			children: [], get childElementCount() { return this.children.length; },
			append(...children) { this.children.push(...children); },
			appendChild(child) { this.children.push(child); }
		})
	};
	element('building-info-content').replaceChildren = function () { this.children = []; };
	element('building-info-content').appendChild = function (child) { this.children.push(child); };
	globalThis.fetch = async (url) => ({ ok: true, json: async () =>
		url.includes('base-ciudad-3d') ? {} : { tiles: [] } });
	const requests = [];
	const three = { GLTFLoader: class {
		load(url, success, progress, failure) { requests.push({ url, success, failure }); }
	} };
	globalThis.window = { THREE: three, maplibregl: {} };
	globalThis.THREE = three;
	const views = [];
	let center = CHURCH_ORIGIN;
	class FakeView {
		constructor(options) { this.options = options; this.handlers = {}; this.layers = new Map(); this.states = new Map(); this.visibility = new Map(); views.push(this); }
		addControl() {}
		on(name, handler) { this.handlers[name] = handler; }
		getBounds() { return {
			getWest: () => center[0], getEast: () => center[0],
			getSouth: () => center[1], getNorth: () => center[1]
		}; }
		getCenter() { return { lng: -68.844306, lat: -32.925132 }; }
		getZoom() { return 16; }
		getSource() { return { setData() {} }; }
		queryRenderedFeatures() { return this.clickedFeature ? [this.clickedFeature] : []; }
		setFeatureState({ id }, state) { this.states.set(id, state); }
		removeFeatureState({ id }) { this.states.delete(id); }
		setLayoutProperty(id, property, value) { this.visibility.set(id, value); }
		addLayer(layer) { this.layers.set(layer.id, layer); }
		removeLayer(id) {
			const layer = this.layers.get(id);
			if (id.startsWith('model-')) layer.onRemove();
			this.layers.delete(id);
		}
		stop() {}
		remove() { this.removed = true; }
	}
	globalThis.maplibregl = {
		Map: FakeView, NavigationControl: class {}, AttributionControl: class {},
		MercatorCoordinate: { fromLngLat: () => ({ x: 0, y: 0, z: 0,
			meterInMercatorCoordinateUnits: () => 1 }) }
	};
	const map = {
		getZoom: () => 13, getCenter: () => ({ lat: 0, lng: 0 }),
		getContainer: () => element('map'), setView() {}, invalidateSize() {},
		hasLayer: (layer) => map.baseLayer === layer,
		removeLayer: () => { map.baseLayer = null; }
	};
	const osm = { addTo: (target) => { target.baseLayer = osm; } };
	initCity3D(map, { OpenStreetMap: osm });
	const open = element('btn-ciudad-3d').listeners.click;
	const close = element('ciudad-3d-close').listeners.click;
	await open();
	assert.equal(element('ciudad-3d-base').value, 'Mapa municipal');
	const color = views[0].options.style.layers.find((layer) => layer.id === 'height-buildings').paint['fill-extrusion-color'];
	const flatColor = views[0].options.style.layers.find((layer) => layer.id === 'flat-buildings').paint['fill-color'];
	assert.equal(color[2], '#A94F45');
	assert.equal(flatColor[2], color[2]);
	assert.equal(flatColor[3], '#afa79c');
	assert.equal(color[3], '#b7afa3');
	assert.match(views[0].options.style.sources.OpenStreetMap.attribution, /openstreetmap\.org\/copyright/);
	assert.equal(views[0].options.style.sources['ESRI Satelital'], undefined);
	views[0].handlers.load();
	await new Promise(setImmediate);
	const base = element('ciudad-3d-base');
	base.value = 'OpenStreetMap';
	base.listeners.change();
	assert.equal(views[0].visibility.get('base-OpenStreetMap'), 'visible');
	assert.equal(views[0].visibility.get('municipal-parcelario'), 'none');
	assert.equal(map.baseLayer, osm);
	base.value = 'Mapa municipal';
	base.listeners.change();
	assert.equal(views[0].visibility.get('base-OpenStreetMap'), 'none');
	assert.equal(views[0].visibility.get('municipal-parcelario'), 'visible');
	assert.equal(map.baseLayer, osm);
	const oldChurch = requests.find((request) => request.url.endsWith('/iglesia.glb'));
	assert.ok(oldChurch);
	assert.equal(requests.length, 2, 'se limita la cantidad de modelos simultáneos');
	assert.equal(requests.some((request) => request.url.endsWith('/arizu.glb')), false);
	views[0].clickedFeature = { id: 0 };
	views[0].handlers.click({ point: {} });
	assert.equal(views[0].states.get(0).selected, true);
	views[0].clickedFeature = { id: 1 };
	views[0].handlers.click({ point: {} });
	assert.equal(views[0].states.has(0), false);
	assert.equal(views[0].states.get(1).selected, true);
	views[0].clickedFeature = null;
	views[0].handlers.click({ point: {} });
	assert.equal(views[0].states.size, 0);
	views[0].handlers.moveend();
	assert.equal(requests.filter((request) => request.url.endsWith('/iglesia.glb')).length, 1);
	center = MODELS_3D.find((model) => model.id === 'arizu').origin;
	views[0].handlers.moveend();
	await new Promise(setImmediate);
	assert.equal(requests.length, 2, 'mover el mapa no debe superar el límite');
	const otherRequest = requests.find((request) => request !== oldChurch);
	otherRequest.success({ scene: { traverse() {} } });
	await new Promise(setImmediate);
	assert.equal(requests.some((request) => request.url.endsWith('/arizu.glb')), true);
	center = CHURCH_ORIGIN;
	close();
	assert.equal(views[0].removed, true);
	await open();
	views[1].handlers.load();
	await new Promise(setImmediate);
	let oldDisposed = 0;
	oldChurch.success({ scene: { traverse(callback) {
		callback({ geometry: { dispose() { oldDisposed++; } } });
	} } });
	await new Promise(setImmediate);
	assert.equal(oldDisposed, 1);
	assert.equal(views[1].layers.has('model-iglesia'), false);
	const newChurch = requests.filter((request) => request.url.endsWith('/iglesia.glb'))[1];
	assert.ok(newChurch);
	let newDisposed = 0;
	newChurch.success({ scene: { traverse(callback) {
		callback({ geometry: { dispose() { newDisposed++; } } });
	} } });
	await new Promise(setImmediate);
	assert.equal(views[1].layers.has('model-iglesia'), true);
	views[1].clickedFeature = { id: 0 };
	views[1].handlers.click({ point: {} });
	assert.equal(views[1].states.has(0), true);
	views[1].layers.get('model-iglesia').pick = () => true;
	views[1].handlers.click({ point: {} });
	assert.equal(views[1].states.size, 0);
	close();
	assert.equal(newDisposed, 1);
});

test('la capa de la iglesia dibuja el modelo en el contexto compartido del mapa', () => {
	const oldThree = globalThis.THREE;
	const oldMaplibre = globalThis.maplibregl;
	const calls = [];
	const scales = [];
	let intersections = [];
	let altitude;
	class Matrix {
		makeTranslation() { return this; }
		scale(vector) { scales.push([vector.x, vector.y, vector.z]); return this; }
		makeRotationX() { return this; }
		makeRotationFromEuler() { return this; }
		multiply() { return this; }
		fromArray() { return this; }
		getInverse() { return this; }
	}
	globalThis.maplibregl = { MercatorCoordinate: { fromLngLat: (lngLat, height) => {
		altitude = height;
		return {
		x: 0, y: 0, z: 0, meterInMercatorCoordinateUnits: () => 1
		};
	} } };
	globalThis.THREE = {
		Camera: class {},
		Scene: class { add() {} },
		AmbientLight: class {},
		DirectionalLight: class { constructor() { this.position = { set() {} }; } },
		Matrix4: Matrix,
		Euler: class {},
		Vector3: class {
			constructor(x, y, z) { this.x = x; this.y = y; this.z = z; }
			applyMatrix4() { return this; }
			sub() { return this; }
			normalize() { return this; }
		},
		Raycaster: class { intersectObject() { return intersections; } },
		WebGLRenderer: class {
			constructor() { this.state = { reset() { calls.push('reset'); } }; }
			render() { calls.push('render'); }
			dispose() { calls.push('dispose'); }
		}
	};
	try {
		const layer = createChurchModelLayer({ updateMatrixWorld() {}, traverse() {} });
		assert.equal(altitude, 0);
		const park = createChurchModelLayer({ traverse() {} }, MODELS_3D.find((model) => model.id === 'parque-pescarmona'));
		assert.equal(altitude, 0.5);
		park.onAdd({ getCanvas: () => ({ clientWidth: 800, clientHeight: 600 }) }, {});
		assert.deepEqual(scales[0], [1.05, -1.05, 1.05]);
		park.onRemove();
		calls.length = 0;
		layer.onAdd({ getCanvas: () => ({ clientWidth: 800, clientHeight: 600 }) }, {});
		assert.deepEqual(scales[1], [1, -1, 1]);
		assert.equal(layer.pick({ x: 400, y: 300 }), false);
		layer.render({}, []);
		assert.equal(layer.pick({ x: 400, y: 300 }), false);
		intersections = [{}];
		assert.equal(layer.pick({ x: 400, y: 300 }), true);
		layer.onRemove();
		assert.deepEqual(calls, ['reset', 'render', 'dispose']);
	} finally {
		if (oldThree === undefined) delete globalThis.THREE; else globalThis.THREE = oldThree;
		if (oldMaplibre === undefined) delete globalThis.maplibregl; else globalThis.maplibregl = oldMaplibre;
	}
});
