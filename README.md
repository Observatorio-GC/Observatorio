# Observatorio Territorial Godoy Cruz

https://observatorio-gc.github.io/Observatorio/.

## Desarrollo local

Vite requiere Node.js 20.19 o posterior dentro de la versión 20, o Node.js
22.12 o posterior. Instalar las dependencias con `npm ci` e iniciar el
servidor de desarrollo con `npm run dev`.

## Vista 3D de edificaciones

El botón **3D** abre una vista inclinable independiente y acerca el mapa para
ver las edificaciones; se puede cambiar el mapa base y volver al mapa 2D.
La vista se abre en la Plaza Godoy Cruz con la base municipal inicial, sin
cambiar la base seleccionada en 2D. También se puede elegir OpenStreetMap o
Google Satelital. Las superficies municipales y los nombres de calles muestran
sus respectivas fuentes en la atribución del mapa. Calles, veredas y parcelario se cargan por
zonas; fuera de su cobertura se muestra un fondo uniforme. El parcelario se
dibuja por encima de las veredas donde ambas capas se superponen; los límites
originales de cada parcela permanecen visibles. Sus contornos y los de las
veredas usan 0,15 mm, equivalentes a aproximadamente 0,57 píxeles CSS.
Los nombres provienen de `scripts/RedVial.js` y aparecen progresivamente: vías principales desde zoom
14, terciarias desde 15 y otras desde 16. Estos umbrales son una aproximación,
no una reproducción del estilo QGIS. Las etiquetas usan Isidora SemiBold con
glifos locales y texto blanco sin halo, aproximándose a la referencia. Los
datos de calles conservan la atribución de OpenStreetMap.

Para regenerar los glifos de la fuente autorizada, instalar la herramienta
`npm install --no-save @mapka/font-sdf@0.6.0` y ejecutar
`node scripts/preparar-fuente-3d.mjs`. El script verifica que la fuente incluya
los caracteres usados por RedVial.

Los volúmenes representan `altura_m`
en metros del archivo `scripts/ciudad3D.js`; las construcciones sin altura se
muestran planas. Se descargan únicamente las zonas visibles.
Las edificaciones del parcelario se muestran opacas, en un gris cálido
aproximado a la referencia de QGIS y sin contornos oscuros; al seleccionar
una, se destaca en color #A94F45. Una luz direccional fija suaviza el relieve
de los volúmenes del parcelario. Los modelos detallados se cargan por zona,
con un máximo de dos cargas simultáneas; los restantes aparecen progresivamente.

Para regenerar la base, con `pyproj`, `shapely` y `pyshp` instalados en Python y un
directorio `data/base-ciudad-3d` vacío, ejecutar
`python scripts/preparar-base-3d.py "C:\ruta\Nuevos modelos"`. Las escenas
de Calles y Veredas usan EPSG:32719 y RedVial usa EPSG:4326. La capa completa
de calles en `Shape Calles/Diferencia - Calles finales.shp` complementa la
escena recortada y se divide en zonas para su carga. El parcelario se
lee desde `Parcelario 11-2026/Parcelario 11-2026.shp`. Ambos shapefiles
requieren sus `.shx` y `.prj` y se reproyectan según este
último (EPSG:5344 en las fuentes actuales). Solo se publican las geometrías,
no sus atributos.

La vista incluye modelos detallados de la basílica, CAU, Correo, Escuela
Rawson, HCD, Ex Bodega Arizu, Cristoforo Colombo, Comisaría 7ª, Cine Teatro
Plaza, Edificio municipal, edificios frente a la plaza, Plaza Godoy Cruz,
Parque Pescarmona y Ex Bodega Tomba. El monumento de la plaza incluye líneas
en el propio modelo para distinguirlo del fondo. Las
ubicaciones y rotaciones proceden de escenas exportadas de QGIS. Al cargar cada modelo, se
ocultan los polígonos principales del parcelario que se superponen con él,
sin modificar los datos originales. El parcelario de la bodega Tomba permanece
visible hasta que se cargan sus cinco piezas. Los puntos de exclusión deben revisarse
si cambian los modelos o la geometría del parcelario.
Al tocar un modelo se abre un panel con su nombre y la información disponible,
salvo en los edificios frente a la plaza, que no muestran ficha.
Three.js se descarga al necesitar el primer modelo; los modelos se cargan al
acercarse a su zona visible. Al volver a 2D se liberan el mapa, los modelos y
las zonas cargadas, por lo que reabrir la vista puede tardar un poco más.
Las cachés de zonas y teselas se limitan para reducir la memoria retenida al
recorrer el mapa; las zonas necesarias para la vista actual se conservan.

Para regenerar los datos después de actualizar el archivo original, ejecutar
`node scripts/generar-ciudad-3d.mjs` desde la carpeta del proyecto y publicar
la carpeta `data/ciudad-3d` junto con el visor.



