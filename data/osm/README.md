# Senderos de parques nacionales (OpenStreetMap)

Senderos, pasarelas, escaleras, huellas de caballo y huellas vehiculares (`highway=path|footway|bridleway|steps|track`) que caen dentro del límite de cada parque nacional de Chile en OpenStreetMap.

Datos © colaboradores de OpenStreetMap, licencia [ODbL](https://www.openstreetmap.org/copyright). La app debe mostrar esa atribución (está en Ajustes).

## Archivos

| Archivo | Qué es |
| --- | --- |
| `parques.json` | Lista de parques: id de la relación en OSM, nombre, slug y región. Se puede editar a mano. |
| `parques/<slug>.geojson` | Senderos completos de cada parque, con todos los puntos. Es la fuente de lo demás. |
| `senderos_parques_nacionales_chile.kmz` | Todo Chile en un KMZ para Google Earth, My Maps u OsmAnd. Una carpeta por parque. |
| `resumen_parques.csv` | Tramos y km por parque. |
| `../../public/data/parques/` | Lo que usa la app: un GeoJSON simplificado (5 m) por parque e `index.json` con el resumen. Solo `index.json` va en la precarga offline; cada parque se guarda cuando se descarga su guía. |

## Actualizar

El workflow **Senderos OSM de parques nacionales** corre el día 3 de cada mes y abre un pull request con los cambios. También se puede correr a mano desde la pestaña Actions, para todos los parques o solo algunos (por slug).

En local:

```bash
python3 scripts/osm/senderos_parques.py todo            # descubrir + descargar + construir
python3 scripts/osm/senderos_parques.py descargar --solo tolhuaca,conguillio
python3 scripts/osm/senderos_parques.py construir       # solo regenera desde data/osm/parques/
```

Si un parque falla al descargar (los servidores de Overpass se saturan seguido), se conserva su archivo anterior y aparece en el log.

## Advertencias

- Las huellas vehiculares (`track`) se cuentan aparte: en el altiplano y la Patagonia muchas son caminos de ripio o de estancias, no senderos.
- La cobertura de OSM es dispareja. Huerquehue, Queulat o Corcovado tienen pocos senderos cargados, y algunos parques ninguno.
- Primera carga (diciembre de 2026): 43 parques con senderos, 3.820 tramos, 2.574 km de senderos. Tolhuaca y los parques sin senderos en OSM (Alberto de Agostini, Isla Guamblín, Francisco Coloane, Melimoyu y los parques de Juan Fernández fuera del archipiélago principal) todavía no están en `parques.json`; el paso `descubrir` del workflow los agrega.
