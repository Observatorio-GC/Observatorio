"""Prepara las escenas Qgis2threejs y RedVial para la base de Ciudad 3D.

Uso: python scripts/preparar-base-3d.py "C:\\ruta\\Nuevos modelos" [directorio_salida]
Requiere pyproj y shapely en el entorno de preparación.
"""

import json
import math
import sys
from collections import defaultdict
from pathlib import Path

from pyproj import Transformer
from shapely import make_valid, set_precision
from shapely.geometry import MultiLineString, Polygon, mapping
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
    for name in ("Calles", "Veredas", "Parcelario"):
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
                parcel_triangles = []
                for i in range(0, len(faces), 3):
                    coords = [points[faces[i + j]] for j in range(3)]
                    triangle = Polygon(coords)
                    if triangle.area == 0:
                        continue
                    x = sum(point[0] for point in coords) / 3
                    y = sum(point[1] for point in coords) / 3
                    if name == "Parcelario":
                        parcel_triangles.append(triangle)
                    else:
                        groups[(math.floor(x / MODEL_CELL_METERS), math.floor(y / MODEL_CELL_METERS))].append(triangle)
                    triangle_count += 1
                if parcel_triangles:
                    parcel = unary_union(parcel_triangles)
                    point = parcel.representative_point()
                    groups[(math.floor(point.x / MODEL_CELL_METERS), math.floor(point.y / MODEL_CELL_METERS))].append(parcel)
        dissolved = []
        for geometries in groups.values():
            if name == "Parcelario":
                items = geometries
            else:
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
