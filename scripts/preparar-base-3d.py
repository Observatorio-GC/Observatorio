"""Prepara las superficies municipales y RedVial para Ciudad 3D.

Uso: python scripts/preparar-base-3d.py "C:\\ruta\\Nuevos modelos" [directorio_salida]
Requiere pyproj, shapely y pyshp en el entorno de preparación.
"""

import json
import math
import sys
from collections import defaultdict
from pathlib import Path

import shapefile
from pyproj import CRS, Transformer
from shapely import make_valid, prepare, set_precision
from shapely.geometry import MultiLineString, Polygon, box, mapping, shape
from shapely.ops import linemerge, transform, unary_union


ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "base-ciudad-3d"
CELL_SIZE = 0.01
MODEL_CELL_METERS = 500
TRANSFORMER = Transformer.from_crs(32719, 4326, always_xy=True)


def keys_for_bounds(bounds):
    west, south, east, north = bounds
    for x in range(math.floor(west / CELL_SIZE), math.floor(east / CELL_SIZE) + 1):
        for y in range(math.floor(south / CELL_SIZE), math.floor(north / CELL_SIZE) + 1):
            yield f"{x}_{y}"


def write_json(path, value):
    def compact(item):
        if isinstance(item, float):
            return round(item, 8)
        if isinstance(item, dict):
            return {key: compact(child) for key, child in item.items()}
        if isinstance(item, (list, tuple)):
            return [compact(child) for child in item]
        return item
    path.write_text(json.dumps(compact(value), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def write_group(name, features, index, counter):
    if not features:
        return
    filename = f"{name}-{counter}.json"
    write_json(OUT / filename, {"type": "FeatureCollection", "features": features})
    for key in {key for feature in features for key in keys_for_bounds(feature["bbox"])}:
        index[key].append(filename)


def prepare_surfaces(root, index):
    counter = 0
    feature_id = 0
    for name in ("Calles", "Veredas"):
        directory = root / name / "data" / "index"
        scene = json.loads((directory / "scene.json").read_text(encoding="utf-8"))
        origin = scene["properties"]["origin"]
        groups = defaultdict(list)
        triangle_count = 0
        for block in scene["layers"][0]["body"]["blocks"]:
            data = json.loads((directory / Path(block["url"]).name).read_text(encoding="utf-8"))
            for feature in data["features"]:
                triangles = feature["geom"]["triangles"]
                vertices = triangles["v"]
                faces = triangles["f"]
                if len(vertices) % 3 or len(faces) % 3:
                    raise ValueError(f"Geometría incompleta en {name}")
                points = [(vertices[i] + origin["x"], vertices[i + 1] + origin["y"])
                          for i in range(0, len(vertices), 3)]
                for i in range(0, len(faces), 3):
                    coords = [points[faces[i + j]] for j in range(3)]
                    triangle = Polygon(coords)
                    if triangle.area == 0:
                        continue
                    x = sum(point[0] for point in coords) / 3
                    y = sum(point[1] for point in coords) / 3
                    groups[(math.floor(x / MODEL_CELL_METERS), math.floor(y / MODEL_CELL_METERS))].append(triangle)
                    triangle_count += 1
        dissolved = []
        for geometries in groups.values():
            merged = unary_union(geometries)
            items = [merged]
            if name == "Veredas":
                dissolved.append(merged)
            features = []
            for item in items:
                geometry = transform(TRANSFORMER.transform, item)
                if not geometry.is_valid:
                    geometry = make_valid(geometry)
                geometry = set_precision(geometry, 1e-8)
                if geometry.is_empty or not geometry.is_valid:
                    raise ValueError(f"Geometría vacía o inválida en {name}")
                features.append({"type": "Feature", "id": feature_id, "bbox": geometry.bounds,
                                 "properties": {"surface": name.lower()}, "geometry": mapping(geometry)})
                feature_id += 1
            write_group("superficie", features, index, counter)
            counter += 1
        if name == "Veredas":
            boundaries = unary_union(dissolved).boundary
            lines = [boundaries] if boundaries.geom_type == "LineString" else boundaries.geoms
            border_groups = defaultdict(list)
            for line in lines:
                coords = list(line.coords)
                for start, end in zip(coords, coords[1:]):
                    x = (start[0] + end[0]) / 2
                    y = (start[1] + end[1]) / 2
                    border_groups[(math.floor(x / MODEL_CELL_METERS), math.floor(y / MODEL_CELL_METERS))].append([start, end])
            for segments in border_groups.values():
                geometry = set_precision(transform(TRANSFORMER.transform, linemerge(MultiLineString(segments))), 1e-8)
                if geometry.is_empty or not geometry.is_valid:
                    raise ValueError("Contorno vacío o inválido en Veredas")
                feature = {"type": "Feature", "id": feature_id, "bbox": geometry.bounds,
                           "properties": {"surface": "veredas-borde"}, "geometry": mapping(geometry)}
                feature_id += 1
                write_group("superficie", [feature], index, counter)
                counter += 1
        print(f"{name}: {triangle_count} triángulos, {len(groups)} zonas")
    counter, feature_id = prepare_parcels(root, index, counter, feature_id)
    prepare_complete_streets(root, index, counter, feature_id)


def repair_polygons(geometry):
    if not geometry.is_valid:
        geometry = make_valid(geometry)
    if geometry.geom_type == "GeometryCollection":
        geometry = unary_union([part for part in geometry.geoms
                                if part.geom_type in ("Polygon", "MultiPolygon")])
    return geometry


def prepare_parcels(root, index, counter, feature_id):
    source = root / "Parcelario 11-2026" / "Parcelario 11-2026.shp"
    crs = CRS.from_wkt(source.with_suffix(".prj").read_text(encoding="utf-8-sig"))
    if not crs.is_projected or any(axis.unit_conversion_factor != 1 for axis in crs.axis_info):
        raise ValueError("El parcelario debe utilizar un CRS proyectado en metros")
    transformer = Transformer.from_crs(crs, 4326, always_xy=True)
    groups = defaultdict(list)
    null_count = 0
    repaired_count = 0
    collapsed_count = 0

    # Abrir únicamente geometrías e índice, nunca los atributos del DBF.
    with shapefile.Reader(shp=str(source), shx=str(source.with_suffix(".shx"))) as reader:
        for number, record in enumerate(reader.iterShapes(), 1):
            if record.shapeType == shapefile.NULL:
                null_count += 1
                continue
            geometry = shape(record.__geo_interface__)
            if geometry.geom_type not in ("Polygon", "MultiPolygon"):
                raise ValueError(f"Geometría no poligonal en parcela {number}")
            if not geometry.is_valid:
                repaired_count += 1
                geometry = repair_polygons(geometry)
            if geometry.is_empty or geometry.geom_type not in ("Polygon", "MultiPolygon"):
                raise ValueError(f"Parcela {number} sin superficie válida")
            area = geometry.area
            point = geometry.representative_point()
            key = (math.floor(point.x / MODEL_CELL_METERS), math.floor(point.y / MODEL_CELL_METERS))
            geometry = repair_polygons(transform(transformer.transform, geometry))
            if geometry.geom_type in ("Polygon", "MultiPolygon") and not geometry.is_empty:
                geometry = set_precision(geometry, 1e-8)
            if geometry.is_empty or geometry.geom_type not in ("Polygon", "MultiPolygon"):
                if area >= 0.001:
                    raise ValueError(f"Parcela {number} perdió su superficie al reproyectar")
                collapsed_count += 1
                continue
            if geometry.is_empty or not geometry.is_valid or geometry.geom_type not in ("Polygon", "MultiPolygon"):
                raise ValueError(f"Parcela {number} vacía o inválida después de reproyectar")
            groups[key].append({"type": "Feature", "id": feature_id, "bbox": geometry.bounds,
                                "properties": {"surface": "parcelario"}, "geometry": mapping(geometry)})
            feature_id += 1
    for features in groups.values():
        write_group("superficie", features, index, counter)
        counter += 1
    print(f"Parcelario: {sum(map(len, groups.values()))} parcelas, {len(groups)} zonas; "
          f"{repaired_count} geometrías reparadas, {null_count} geometrías nulas y "
          f"{collapsed_count} superficies inferiores a 0,001 m² omitidas")
    return counter, feature_id


def prepare_complete_streets(root, index, counter, feature_id):
    source = root / "Shape Calles" / "Diferencia - Calles finales.shp"
    crs = CRS.from_wkt(source.with_suffix(".prj").read_text(encoding="utf-8-sig"))
    if not crs.is_projected or any(axis.unit_conversion_factor != 1 for axis in crs.axis_info):
        raise ValueError("Las calles deben utilizar un CRS proyectado en metros")
    transformer = Transformer.from_crs(crs, 4326, always_xy=True)
    groups = defaultdict(list)
    with shapefile.Reader(shp=str(source), shx=str(source.with_suffix(".shx"))) as reader:
        for number, record in enumerate(reader.iterShapes(), 1):
            if record.shapeType == shapefile.NULL:
                raise ValueError(f"Geometría nula en calles {number}")
            geometry = repair_polygons(shape(record.__geo_interface__))
            if geometry.is_empty or geometry.geom_type not in ("Polygon", "MultiPolygon"):
                raise ValueError(f"Geometría no poligonal en calles {number}")
            west, south, east, north = geometry.bounds
            prepare(geometry)
            for x in range(math.floor(west / MODEL_CELL_METERS), math.floor(east / MODEL_CELL_METERS) + 1):
                for y in range(math.floor(south / MODEL_CELL_METERS), math.floor(north / MODEL_CELL_METERS) + 1):
                    cell = box(x * MODEL_CELL_METERS, y * MODEL_CELL_METERS,
                               (x + 1) * MODEL_CELL_METERS, (y + 1) * MODEL_CELL_METERS)
                    if not geometry.intersects(cell):
                        continue
                    clipped = repair_polygons(geometry.intersection(cell))
                    if clipped.is_empty or clipped.geom_type not in ("Polygon", "MultiPolygon"):
                        continue
                    groups[(x, y)].append(clipped)
    for parts in groups.values():
        geometry = repair_polygons(transform(transformer.transform, unary_union(parts)))
        geometry = set_precision(geometry, 1e-8)
        if geometry.is_empty or not geometry.is_valid or geometry.geom_type not in ("Polygon", "MultiPolygon"):
            raise ValueError("Geometría vacía o inválida en calles completas")
        feature = {"type": "Feature", "id": feature_id, "bbox": geometry.bounds,
                   "properties": {"surface": "calles"}, "geometry": mapping(geometry)}
        write_group("superficie", [feature], index, counter)
        counter += 1
        feature_id += 1
    print(f"Calles completas: {len(groups)} zonas")


def prepare_streets(index):
    text = (ROOT / "scripts" / "RedVial.js").read_text(encoding="utf-8-sig")
    data = json.loads(text[text.index("{"):].strip().rstrip(";"))
    groups = defaultdict(list)
    for ident, source in enumerate(data["features"]):
        name = source["properties"].get("name")
        geometry = source.get("geometry")
        if not name or not geometry or geometry["type"] not in ("LineString", "MultiLineString"):
            continue
        lines = [geometry["coordinates"]] if geometry["type"] == "LineString" else geometry["coordinates"]
        points = [point for line in lines for point in line]
        if not points:
            continue
        bounds = [min(p[0] for p in points), min(p[1] for p in points),
                  max(p[0] for p in points), max(p[1] for p in points)]
        key = next(keys_for_bounds(bounds))
        groups[key].append({"type": "Feature", "id": ident, "bbox": bounds,
                            "properties": {"name": name, "highway": source["properties"].get("highway") or ""},
                            "geometry": geometry})
    for counter, features in enumerate(groups.values()):
        write_group("calles", features, index, counter)
    print(f"Etiquetas: {sum(map(len, groups.values()))} tramos")


def main():
    global OUT
    if len(sys.argv) not in (2, 3):
        raise SystemExit(__doc__)
    if len(sys.argv) == 3:
        OUT = Path(sys.argv[2])
    OUT.mkdir(parents=True, exist_ok=True)
    existing = list(OUT.glob("*.json"))
    if existing:
        raise SystemExit(f"El directorio de salida no está vacío: {OUT}")
    index = defaultdict(list)
    prepare_surfaces(Path(sys.argv[1]), index)
    prepare_streets(index)
    write_json(OUT / "manifest.json", dict(index))


if __name__ == "__main__":
    main()
