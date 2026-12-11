export const CHURCH_ORIGIN = [-68.84477439790456, -32.92626924769913];
const TOMBA_INFO = {
	name: 'Ex Bodega Tomba',
	title: 'Antigua Bodega Tomba o posteriormente “El Globo”',
	status: 'Bien del Patrimonio Cultural Municipal',
	construction: '1885',
	use: 'Establecimiento vitivinícola – actualmente sin uso',
	location: 'Avenida San Martín y Rivadavia'
};
export const MODELS_3D = [
	{
		id: 'iglesia', name: 'Basílica San Vicente Ferrer', origin: CHURCH_ORIGIN,
		footprints: [[-68.84486357088808, -32.926363493627754]], rotation: [0, 0, -12],
		description: 'Referente espiritual e hito visual del centro cívico; su aguja central domina el perfil urbano alrededor de la plaza.',
		status: 'Patrimonio Cultural Provincial', inauguration: '1912', style: 'Neogótico', location: 'Lavalle 60'
	},
	{
		id: 'cau', name: 'Centro de Atención Unificada (CAU)', origin: [-68.84367725297659, -32.925660547826126],
		footprints: [[-68.8430856551298, -32.9260918349403], [-68.84367474785769, -32.92568145276998]], rotation: [0, 0, -15],
		description: 'Atención ciudadana y gestión administrativa municipal.',
		status: 'Patrimonio Cívico Municipal', inauguration: 'Mediados del siglo XX', style: 'Modernismo institucional', location: 'Perito Moreno 72'
	},
	{
		id: 'correo', name: 'Edificio Correo Argentino', origin: [-68.84358102209616, -32.92545370951709],
		footprints: [[-68.84367163188519, -32.925452021220835], [-68.8433555406588, -32.925379814224996]], rotation: [0, 0, -12],
		description: 'Pieza clave del conjunto cívico que consolida el borde institucional de la plaza con sobriedad formal y escala urbana.',
		status: 'Patrimonio Arquitectónico Institucional', inauguration: 'Década de 1940', style: 'Racionalismo institucional', location: 'Perito Moreno 50'
	},
	{
		id: 'escuela-rawson', name: 'Escuela Dr. Guillermo Rawson / Juliana Aguirre', origin: [-68.84276871883068, -32.926061107692355], rotation: [0, 0, -15],
		description: 'Representante de la arquitectura escolar fundacional de Mendoza, concebida como edificio-monumento para la educación pública.',
		status: 'Patrimonio Arquitectónico Educativo', inauguration: 'Principios del siglo XX (Plan de Escuelas Monumentales)', style: 'Eclecticismo academicista escolar', location: 'Azopardo 76'
	},
	{
		id: 'hcd', name: 'Honorable Concejo Deliberante (HCD)', origin: [-68.84326721582934, -32.92508485403507], footprint: [-68.84322273561544, -32.92510434277381], rotation: [0, 0, 0],
		description: 'Recinto deliberativo donde se sancionan las ordenanzas del departamento; articula el frente cívico sobre calle Perito Moreno.',
		status: 'Sede Legislativa Departamental', inauguration: 'Década de 1930 / Remodelaciones institucionales', style: 'Neocolonial / Institucional mendocino', location: 'Rivadavia 448'
	},
	{
		id: 'arizu', name: 'Ex Bodega Arizu', origin: [-68.8436068820374, -32.90925508925422],
		footprints: [
			[-68.84429148141655, -32.91008644397749], [-68.8438154366564, -32.90982283798059],
			[-68.84342288061615, -32.91007077642853], [-68.84380263593589, -32.90974500142311],
			[-68.84379210227287, -32.909666759689415], [-68.84378093006681, -32.909588260241584],
			[-68.84376975786076, -32.90951064281003], [-68.84375976167637, -32.90943243736762],
			[-68.84375133382719, -32.90935379091708], [-68.84415133233912, -32.909490740480514],
			[-68.84347955016142, -32.908341168253], [-68.8429727675019, -32.908396288757146],
			[-68.84296857608716, -32.90840220377875], [-68.84371771890093, -32.908795768625005],
			[-68.8437108097735, -32.908716225457965], [-68.8437031656325, -32.908637446704944],
			[-68.84352657265369, -32.908573822094], [-68.84351329463378, -32.9084957471165],
			[-68.8434972584755, -32.90841647039183], [-68.84425097989376, -32.9099126847066],
			[-68.84423337448155, -32.909830796846265], [-68.84421495504182, -32.9097512757296],
			[-68.84419285869679, -32.909670457313986], [-68.84417254292208, -32.90958897371112],
			[-68.84399661007721, -32.90891032605672], [-68.84397435386673, -32.90882973579534],
			[-68.84395497155924, -32.90875435618004], [-68.84393702987832, -32.908675959634124],
			[-68.84391728006406, -32.90859489866404], [-68.84389244953942, -32.9085145965392],
			[-68.84373505924901, -32.90922668686038], [-68.8430204083244, -32.90934979703725],
			[-68.84431419113035, -32.91014681358094]
		], rotation: [0, 0, 0],
		description: 'Emblema del desarrollo agroindustrial mendocino; conserva sus naves históricas, cavas subterráneas y fachadas.',
		status: 'Monumento Histórico Nacional', inauguration: '1888 (fundación) / Década de 1920 (nave principal)', style: 'Arquitectura industrial vitivinícola', location: 'Av. San Martín 1515'
	},
	{
		id: 'cristoforo', name: 'Espacio Patrimonial y Artístico Cristoforo Colombo', origin: [-68.84276141815924, -32.92205623377654],
		footprints: [
			[-68.8432342594102, -32.92213649405587], [-68.84341099076906, -32.92214331609658],
			[-68.84287292629556, -32.92203452879823], [-68.84320151872792, -32.92197617454463],
			[-68.84398897779275, -32.92205622286504], [-68.84336673544051, -32.92194252276624]
		], rotation: [0, 0, 78],
		description: 'Centro cultural y sala de exposiciones, antigua Sociedad Italiana de Socorros Mutuos.',
		status: 'Bien del Patrimonio Cultural Municipal', inauguration: '1929 (antigua sede de la Sociedad Italiana)', style: 'Eclecticismo academicista', location: 'Antonio Tomba 246'
	},
	{
		id: 'comisaria', name: 'Comisaría 7ª de Godoy Cruz', origin: [-68.84500049333491, -32.92604288819049],
		footprints: [
			[-68.84519894665837, -32.92599368075866], [-68.84521022687879, -32.92608663676419],
			[-68.84526458596763, -32.92627187406079], [-68.84514686345558, -32.926099200144776],
			[-68.8451913724512, -32.926296988038686], [-68.84513660149413, -32.9263603810099]
		], rotation: [0, 0, -2],
		description: 'Parte del anillo fundacional de equipamiento público que estructuró el casco céntrico del departamento.',
		status: 'Edificio Institucional Histórico', inauguration: 'Primera mitad del siglo XX', style: 'Academicismo institucional sobrio', location: 'Lavalle y Colón'
	},
	{
		id: 'cine-plaza', name: 'Cine Teatro Plaza', origin: [-68.84506730525109, -32.924947766125776],
		footprint: [-68.84531940508435, -32.92492414153182], rotation: [0, 0, -2],
		description: 'Principal escenario cultural de Godoy Cruz; mantiene intacta su emblemática marquesina, foyer y sala histórica.',
		status: 'Bien del Patrimonio Cultural Municipal', inauguration: '1946', style: 'Art Déco', location: 'Colón 27'
	},
	{
		id: 'edificio-municipal', name: 'Edificio municipal',
		origin: [-68.84252092503557, -32.92522263203546], rotation: [0, 0, 168],
		footprints: [
			[-68.84283242696515, -32.92509886360323], [-68.84288282431521, -32.925287517082694],
			[-68.84226703626129, -32.925252064362034]
		]
	},
	{
		id: 'edificios-frente-plaza-1', name: 'Edificios frente a la plaza 1', showInfo: false,
		origin: [-68.8439801075273, -32.9245179128744], rotation: [0, 0, -11],
		footprints: [
			[-68.84370206062454, -32.924605299385405], [-68.8441183144889, -32.92453030944645],
			[-68.84327629731555, -32.92472293394613], [-68.84433542265585, -32.9243865457604],
			[-68.8437249685237, -32.9244788902273], [-68.84357003776121, -32.92457714714495],
			[-68.84310328803889, -32.92471305757985], [-68.84302780360997, -32.9247526992378],
			[-68.84390556401189, -32.9244294303652], [-68.84425608581017, -32.9245051977458],
			[-68.84457030070173, -32.924398752954346]
		]
	},
	{
		id: 'parque-pescarmona', name: 'Parque Pescarmona',
		origin: [-68.84195312389373, -32.924088058419564], altitude: 0.5, scale: 1.05, rotation: [0, 0, -102],
		bounds: [-68.8428794626552, -32.92511516622375, -68.84084123483464, -32.922909746724876],
		footprints: [
			[-68.8420614868745, -32.92363506087792], [-68.84215686842121, -32.92408113196406],
			[-68.84238692110031, -32.92399845900277], [-68.84206399344741, -32.923688245881536],
			[-68.84217213391197, -32.92389845410118], [-68.8418411581538, -32.923163779331794]
		]
	},
	{
		id: 'plaza-godoy-cruz', name: 'Plaza Godoy Cruz',
		origin: [-68.84436819911313, -32.925223959424756], altitude: -3, rotation: [0, 0, 0],
		bounds: [-68.84501515375183, -32.92580726322838, -68.84363619350171, -32.92464660674347],
		footprints: []
	},
	{
		id: 'ex-bodega-tomba-9', ...TOMBA_INFO,
		origin: [-68.84726066759933, -32.923592330261016], rotation: [0, 0, -15], footprints: []
	},
	{
		id: 'ex-bodega-tomba-8', ...TOMBA_INFO,
		origin: [-68.84726224764272, -32.92359154165089], rotation: [0, 0, -15],
		footprints: [[-68.84765945233339, -32.923475142334375]],
		requiresModels: ['ex-bodega-tomba-7']
	},
	{
		id: 'ex-bodega-tomba-7', ...TOMBA_INFO,
		origin: [-68.84726303701852, -32.92359154261325], rotation: [0, 0, -15], footprints: []
	},
	{
		id: 'ex-bodega-tomba-5', ...TOMBA_INFO,
		origin: [-68.84726458362987, -32.92361018463225], rotation: [0, 0, -16],
		footprints: [
			[-68.84686854782518, -32.92364673381221],
			[-68.84666151440659, -32.923284808849125],
			[-68.84690974774735, -32.923259076410524]
		]
	}
];

export function containsPoint(geometry, point) {
	function inRing(ring) {
		let inside = false;
		for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
			const [x, y] = ring[i];
			const [previousX, previousY] = ring[j];
			if ((y > point[1]) !== (previousY > point[1]) &&
				point[0] < (previousX - x) * (point[1] - y) / (previousY - y) + x) {
				inside = !inside;
			}
		}
		return inside;
	}

	function inPolygon(polygon) {
		return polygon.length > 0 && inRing(polygon[0]) && !polygon.slice(1).some(inRing);
	}

	if (!geometry) return false;
	if (geometry.type === 'Polygon') return inPolygon(geometry.coordinates);
	if (geometry.type === 'MultiPolygon') return geometry.coordinates.some(inPolygon);
	return false;
}

export function coveredByLoadedModel(geometry, modelLayers, bbox) {
	return MODELS_3D.some((model) =>
		modelLayers.has(model.id) &&
		(!model.requiresModels || model.requiresModels.every((id) => modelLayers.has(id))) &&
		(model.footprints || [model.footprint || model.origin]).some((point) =>
			(!bbox || (point[0] >= bbox[0] && point[0] <= bbox[2] &&
				point[1] >= bbox[1] && point[1] <= bbox[3])) && containsPoint(geometry, point)));
}

export function withoutCoveredPolygons(feature, modelLayers) {
	if (feature.geometry.type !== 'MultiPolygon') {
		return coveredByLoadedModel(feature.geometry, modelLayers, feature.bbox) ? null : feature;
	}
	const polygons = feature.geometry.coordinates.filter((polygon) =>
		!coveredByLoadedModel({ type: 'Polygon', coordinates: polygon }, modelLayers, feature.bbox));
	if (polygons.length === feature.geometry.coordinates.length) return feature;
	if (!polygons.length) return null;
	return { ...feature, geometry: { ...feature.geometry, coordinates: polygons } };
}

export function modelIntersectsBounds(model, bounds) {
	if (model.bounds) {
		return model.bounds[0] <= bounds[2] && model.bounds[2] >= bounds[0] &&
			model.bounds[1] <= bounds[3] && model.bounds[3] >= bounds[1];
	}
	const points = [model.origin, ...(model.footprints || (model.footprint ? [model.footprint] : []))];
	const lngs = points.map((point) => point[0]);
	const lats = points.map((point) => point[1]);
	return Math.min(...lngs) <= bounds[2] && Math.max(...lngs) >= bounds[0] &&
		Math.min(...lats) <= bounds[3] && Math.max(...lats) >= bounds[1];
}

export function disposeModel(model) {
	const geometries = new Set();
	const materials = new Set();
	const textures = new Set();
	model.traverse((object) => {
		if (object.geometry) geometries.add(object.geometry);
		const items = Array.isArray(object.material) ? object.material : [object.material];
		items.filter(Boolean).forEach((material) => materials.add(material));
	});
	materials.forEach((material) => {
		Object.values(material).forEach((value) => {
			if (value && value.isTexture) textures.add(value);
		});
		material.dispose();
	});
	textures.forEach((texture) => texture.dispose());
	geometries.forEach((geometry) => geometry.dispose());
}

export function outlinePlazaMonument(model) {
	const parts = [];
	model.traverse((object) => {
		if (object.isMesh && /^(?:0[1-9]|1[0-6])_/.test(object.name)) parts.push(object);
	});
	if (!parts.length) {
		console.warn('No se encontraron las piezas del monumento de la plaza para aplicar el contorno.');
		return;
	}
	const material = new THREE.ShaderMaterial({
		side: THREE.BackSide,
		depthWrite: false,
		vertexShader: `
			void main() {
				vec3 expanded = position + normal * 0.1;
				gl_Position = projectionMatrix * modelViewMatrix * vec4(expanded, 1.0);
			}
		`,
		fragmentShader: `
			void main() {
				gl_FragColor = vec4(0.24, 0.23, 0.21, 1.0);
			}
		`
	});
	parts.forEach((part) => {
		const outline = new THREE.Mesh(part.geometry, material);
		outline.renderOrder = 1;
		part.add(outline);
	});
}

export function createChurchModelLayer(model, config = MODELS_3D[0]) {
	const origin = maplibregl.MercatorCoordinate.fromLngLat(config.origin, config.altitude || 0);
	const scale = origin.meterInMercatorCoordinateUnits() * (config.scale === undefined ? 1 : config.scale);
	let camera, scene, renderer, transform, map;
	let rendered = false;

	return {
		id: `model-${config.id}`,
		type: 'custom',
		renderingMode: '3d',
		onAdd(mapInstance, gl) {
			map = mapInstance;
			camera = new THREE.Camera();
			scene = new THREE.Scene();
			if (config.id === 'plaza-godoy-cruz') outlinePlazaMonument(model);
			scene.add(model);
			scene.add(new THREE.AmbientLight(0xffffff, 0.8));
			const light = new THREE.DirectionalLight(0xffffff, 0.8);
			light.position.set(0, 100, 100);
			scene.add(light);
			transform = new THREE.Matrix4()
				.makeTranslation(origin.x, origin.y, origin.z)
				.scale(new THREE.Vector3(scale, -scale, scale))
				.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(
					...config.rotation.map((degrees) => degrees * Math.PI / 180), 'XYZ')))
				.multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
			renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl });
			renderer.autoClear = false;
		},
		render(gl, matrix) {
			camera.projectionMatrix = new THREE.Matrix4().fromArray(matrix).multiply(transform);
			renderer.state.reset();
			renderer.render(scene, camera);
			rendered = true;
		},
		pick(point) {
			if (!rendered) return false;
			const canvas = map.getCanvas();
			const x = point.x / canvas.clientWidth * 2 - 1;
			const y = 1 - point.y / canvas.clientHeight * 2;
			const inverse = new THREE.Matrix4().getInverse(camera.projectionMatrix);
			const near = new THREE.Vector3(x, y, -1).applyMatrix4(inverse);
			const far = new THREE.Vector3(x, y, 1).applyMatrix4(inverse);
			const raycaster = new THREE.Raycaster(near, far.sub(near).normalize());
			model.updateMatrixWorld(true);
			return raycaster.intersectObject(model, true).length > 0;
		},
		onRemove() {
			if (renderer) renderer.dispose();
			disposeModel(model);
		}
	};
}
