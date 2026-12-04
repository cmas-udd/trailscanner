# Especies por sendero (iNaturalist)

Listas de especies de cada sendero armadas con observaciones de [iNaturalist](https://www.inaturalist.org) con grado de investigación (confirmadas por al menos dos personas).

## Archivos

| Archivo | Qué es |
| --- | --- |
| `senderos/<parque>.geojson` | Trazado de cada sendero. Mirador Cuernos viene del GPX del equipo; el resto se calculó sobre la red de senderos de OSM (`data/osm/parques/`). Se puede corregir a mano o reemplazar por GPX. |
| `<parque>/observaciones.json` | Observaciones descargadas (una por línea): especie, ubicación, mes y si la ubicación está difuminada. |
| `<parque>/taxones.json` | Nombre científico, nombre común en español, grupo y foto por defecto con su licencia, por especie. |
| `<parque>/especies_por_sendero.json` | Resultado para la app: especies de cada sendero con frecuencia, meses, foto y si es sensible, más la lista completa del parque. |
| `<parque>/revision.csv` | Lo mismo en una tabla para que el equipo revise. La columna `revision_equipo` es para anotar (quitar, cambiar frecuencia, etc.). |
| `../equipo/fotos_flores.csv` | Fotos propias del equipo (guía de flores). Tienen prioridad sobre cualquier otra foto. |

## Cómo se arma

`python3 scripts/inat/especies_senderos.py todo --parque torres-del-paine`

El workflow **Especies por sendero (iNaturalist)** lo corre solo cuando cambia el script, un trazado o las fotos del equipo, y deja el resultado en la misma rama.

- Una observación cuenta para un sendero si está a 300 m o menos del trazado. Si el sendero tiene menos de 30 observaciones, se amplía a 1 km y queda anotado en `buffer_usado_m`.
- Las observaciones con ubicación difuminada no se asignan a senderos. Una especie queda como sensible si iNaturalist difumina el 80 % o más de sus observaciones (lo hace con especies amenazadas o perseguidas) o si está amenazada.
- Frecuencia: **Frecuente** si está en el 20 % de especies más observadas del sendero (mínimo 5 observaciones); **Rara** con 1 o 2; **Estacional** si es planta y el 80 % de sus observaciones cae en 3 meses; **Posible** el resto. En iNaturalist casi todas las observaciones son de verano porque es cuando hay visitantes, así que los meses indican cuándo se ha visto, no cuándo existe.
- Foto: primero la del equipo, después la que ya tiene la app y por último la foto por defecto de la especie en iNaturalist si su licencia es CC0, CC BY o CC BY-NC. Las CC BY-NC sirven mientras la app sea gratuita; si en algún momento se cobra, hay que reemplazarlas (`origen_foto = inaturalist-nc`).

Siempre conviene que alguien que conozca el sendero revise la lista antes de publicarla.
