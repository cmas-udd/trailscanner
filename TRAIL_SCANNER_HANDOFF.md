# Trail Scanner · Guía para convertir el prototipo en una app real

> Documento de traspaso para un desarrollador o un asistente de IA (por ejemplo Claude).
> Describe qué es la app, cómo está construido este prototipo, qué es real y qué es simulado,
> y un plan concreto para llevarlo a una app móvil nativa.

## 1. Qué es Trail Scanner

Guía de campo 100 % offline para parques y reservas de la Patagonia (piloto: Torres del Paine).

El centro del producto es la relación Parque → Sendero → Especies del sendero → Reconocimiento con IA en el dispositivo → Bitácora.

Principios que no se deben romper:

1. Todo funciona sin señal. Los parques no tienen cobertura. Internet solo se usa *antes* (descargar guías) y *después* (sincronizar).
2. Edge AI. El reconocimiento de especies corre en el teléfono, nunca en un servidor. El resultado se ordena según las especies conocidas del sendero, la temporada y la ubicación.
3. El usuario confirma. La IA propone (con % de confianza y rasgos a verificar); el usuario confirma o marca "No estoy seguro".
4. Especies sensibles (huemul, puma): su ubicación se guarda y comparte siempre aproximada.
5. Ciencia ciudadana. Los avistamientos se validan y se envían a la base de datos del proyecto al recuperar conexión.

## 2. Estado actual

Es una app React 19 + Vite 8 + TypeScript empaquetada con Capacitor 8 para Android e iOS (también funciona como PWA instalable).

| Funcionalidad | Estado |
| --- | --- |
| Todas las pantallas y la navegación (incluye botón atrás de Android) | Real |
| Funcionamiento offline (service worker en web, archivos locales en la app nativa) | Real |
| Persistencia local (bitácora, recorridos, descargas, sesión) | Real (`localStorage`) |
| Cámara (vista en vivo, captura, galería) | Real |
| Reconocimiento de especies | Real, en el teléfono (ver sección 3). Modelo YOLOv5 del proyecto + similitud con fotos propias |
| Imágenes | Solo fotos propias del proyecto. Especies sin foto muestran el ícono de Elun |
| Sendero piloto Mirador Cuernos y Salto Grande | Datos reales: trazado del GPX del equipo, caminos del KMZ, puntos de interés y las especies del listado "1-Mirador Cuernos" |
| Avance del recorrido | GPS real con "Comenzar recorrido" dentro del parque (proyecta la posición sobre el trazado GPX). Fuera del parque se ofrece la simulación a 20x |
| Otros senderos (Base Torres, Grey, etc.) | Trazado ilustrativo y lista de especies de referencia. Pendiente cargar sus GPX y listados |
| Descarga de guías por parque | Simulada (barra de progreso): todo viene incluido en la app |
| Cuentas, sincronización, ranking, publicación | Simulados, solo locales (no hay backend) |
| Idioma inglés | Seleccionable, textos aún solo en español |

## 3. IA en el dispositivo (edge AI)

Archivos: `src/ai/recognizer.ts`, `public/models/`, `scripts/ai/export_model.py`, `scripts/build_assets.py`.

1. Modelo: el YOLOv5m entrenado por el equipo (`floresypumas`, 10 clases, mAP@0.5 = 0,85 en su validación) convertido a ONNX con dos salidas: detecciones y un *embedding* de 768 valores. Cuantizado a int8: pasa de 84 MB a 22 MB y coincide con el original en 220 de 221 imágenes de prueba.
2. Ejecución: ONNX Runtime Web (WebAssembly) dentro de la app, sin internet. Tarda de 1 a 2 s por foto en un computador; en teléfonos de gama media se espera algo similar o un poco más.
3. Similitud con fotos propias: `public/models/gallery.bin` guarda los embeddings de las 30 fotos de especies del proyecto (con recortes y variaciones) y de recortes de las imágenes del entrenamiento. Así la app puede sugerir especies que el detector no conoce.
4. Fusión calibrada: la similitud compite con el detector. Sin esto, el detector (que solo conoce 10 clases) afirmaba "puma" ante un guanaco u "orquídea del litoral" ante casi cualquier flor amarilla. Con la fusión, las afirmaciones falsas de clases del detector en fotos de otras especies bajaron de 8 de 30 a 1 de 30.
5. Contexto: se ajusta según las especies del sendero activo, su frecuencia y la temporada de floración.
6. El usuario confirma: el resultado indica si viene del "Modelo entrenado" o de "Similitud con fotos" y, en el segundo caso, advierte que conviene revisar los rasgos.

Clases del modelo y su especie en el catálogo: `Zapatitos → zapatito`, `astroemeria → amancay`, `chilco → chilco`, `gotadesangre → gota-de-sangre`, `notro → notro`, `orqLitoral → orq-litoral`, `orqPorcelana → orq-porcelana`, `puma` y `pumaCub → puma`. La clase genérica `Flowes` se ignora.

Limitaciones conocidas:
- Con una sola foto por especie, la similitud acierta cerca de 4 de cada 10 veces en fotos nuevas. Mejora mucho al agregar más fotos por especie: basta con ponerlas en la carpeta de fotos y volver a correr `scripts/build_assets.py`.
- Para que una especie pase a "Modelo entrenado", hay que reentrenar YOLOv5 con fotos etiquetadas de esa especie (unas 50 a 100 por especie) y exportar con `scripts/ai/export_model.py`.
- Los nombres de amancay, gota de sangre y orquídea del litoral están por confirmar con un especialista.

### Actualizar el modelo o las fotos

```bash
# 1. Exportar un nuevo best.pt (requiere torch y el repo ultralytics/yolov5)
python3 scripts/ai/export_model.py --yolov5 ./yolov5 --weights best.pt --calib <fotos de terreno> --out public/models/trailscanner.onnx
# 2. Regenerar fotos optimizadas, galería de similitud y geometría del sendero
python3 scripts/build_assets.py --fotos "<Senderos/Mirador Cuernos y Salto grande/fotos 500x500>" \
  --gpx "<miradorCuernos.gpx>" --kml <doc.kml del KMZ> --poi <convertcsv.csv> \
  --modelo public/models/trailscanner.onnx --detect <floresypumas_detect>
```
Si se agregan clases nuevas, actualizar `MODEL_CLASSES` y `CLASS_TO_SPECIES` en `src/ai/recognizer.ts`.

## 3b. Cómo ejecutarlo

```bash
pnpm install
pnpm dev        # servidor de desarrollo (navegador)
pnpm build      # genera dist/
pnpm android    # compila, sincroniza y abre el proyecto en Android Studio (requiere Node 24 para Capacitor)
pnpm ios        # igual para Xcode (solo en Mac)
```

Requiere Node 22+ y pnpm 10 (la CLI de Capacitor usa Node 24, por eso los scripts usan `npx -p node@24`). `vite.config.ts` incluye plugins de Figma Make; si estorban fuera de Make, se pueden quitar dejando `react()`, `tailwindcss()` y `elunPwaPrecache()`.

APK sin instalar nada: al subir el proyecto a GitHub, el flujo `.github/workflows/android.yml` compila un APK de prueba y lo deja en la pestaña Actions como artefacto descargable.

En el computador se muestra un panel lateral con todas las pantallas para saltar a cualquiera. En el teléfono: Perfil, luego Ajustes, luego Mapa de pantallas.

## 4. Estructura del código

```
src/
  App.tsx            Contenedor: panel de revisión + marco de teléfono + router de pantallas
  store.tsx          Estado global, navegación por pila, persistencia, recorrido activo, descargas
  data.ts            Catálogo: especies, senderos, parques, ranking, colaboradores
  ai/recognizer.ts   IA en el dispositivo: detector + similitud + contexto del sendero
  geo/               Trazado real de Mirador Cuernos (generado desde GPX y KMZ)
  ui.tsx             Componentes compartidos: Photo, TopBar, TabBar, Sheet, Segmented, TrailMap…
  Logo.tsx           Logo vectorial de Trail Scanner (versión clara y oscura)
  install.tsx        Botón "Descargar app", QR e instrucciones de instalación
  pwa.ts             Registro del service worker y evento de instalación
  screenIndex.ts     Índice de todas las pantallas (para revisión)
  screens/
    Start.tsx        Splash, idioma, inicio de sesión, permisos
    Explore.tsx      Inicio, explorar (lista/mapa), parque, mis guías offline
    Trail.tsx        Sendero, guía de especies, ficha de especie
    Field.tsx        Recorrido activo, cámara IA, resultado, nuevo avistamiento, resumen
    Me.tsx           Bitácora, detalle de avistamiento, perfil, recorridos, publicar, ranking, fotos, colaboradores, ajustes
public/
  sw.js              Service worker (precarga todo para uso sin señal)
  manifest.webmanifest
  assets/species/    Fotos propias del proyecto (800x800)
  assets/icons/      Íconos de Elun para especies sin foto propia
  models/            trailscanner.onnx (IA) y galería de similitud
  icons/             Íconos de la app
```

## 5. Pantallas (rutas)

La navegación es una pila (`push`, `back`, `replace`, `reset`) definida en `src/store.tsx` (`type Route`).

| Ruta | Pantalla |
| --- | --- |
| `splash`, `language`, `login`, `permissions` | Entrada a la app |
| `home` | Inicio: guía descargada destacada, accesos rápidos, especies, últimos avistamientos |
| `explore` (`view: Lista \| Mapa`) | Áreas protegidas, recintos privados, catálogo por grupo, mapa de la región |
| `park` | Ficha del parque, descarga de la guía, código de acceso para recintos privados |
| `downloads` | Mis guías offline, almacenamiento, modelo de IA |
| `trail` | Ficha del sendero: mapa, datos, especies con frecuencia, seguridad, "Comenzar recorrido" |
| `guide` | Guía de especies de un sendero o de un grupo (Fauna/Flora/Fungi) |
| `species` | Ficha de especie: rasgos, hábitat, temporada, dónde verla, similares |
| `tracking` | Recorrido activo: mapa, km, tiempo, especie probable del tramo, cámara, terminar |
| `camera` → `result` → `sighting` | Identificación con IA → confirmar → registrar avistamiento |
| `summary` | Resumen del recorrido al finalizar |
| `journal`, `observation` | Bitácora (avistamientos y colección) y detalle |
| `profile`, `saved`, `publish`, `ranking`, `highlights`, `collaborators`, `settings` | Perfil y secundarias |

## 6. Modelo de datos (ver `src/data.ts` y `src/store.tsx`)

- Species: `id, name, scientific, group (Fauna|Flora|Fungi), kind, img, status (estado de conservación), sensitive?, summary, features[], habitat, size, months[], similar[]`
- Trail: `id, parkId, name, km, hours, difficulty, climb, habitats[], description, path (SVG), waypoints[], species: [speciesId, frecuencia][]`
  - Frecuencia: `Frecuente | Posible | Estacional | Rara`
- Park: `id, name, kind (protegido|privado), region, sizeMb, center [lat,lng], code? (recintos privados)`
- Observation: `id, speciesId, trailId, date, photo?, confidence, count, behavior, notes, approx, shared?, status (validada|confirmada|sin-confirmar)`
- SavedRoute: `id, trailId, date, km, seconds, observationIds[], state (local|en-cola|publicada), title?`
- Active (recorrido en curso): `trailId, startedAt, demo, observationIds[], gps? (metros, avance, última posición)`

Los nombres científicos vienen del listado "Listado de Senderos.xlsx" del equipo. La gota de sangre sigue como "Identificación por confirmar".

## 7. Identidad visual

- Colores: oscuro `#1C2129`, verde `#5AA741`, naranja `#E04A07`, gris claro `#F4F4F4`, gris `#A0A0A0`, blanco. Verde del logo `#00A434`.
- Tipografía: Poppins (400–800).
- Acción principal: naranja. Secundaria: verde. Terciaria: oscuro.
- Logo: `src/Logo.tsx` (lupa verde con flor naranja + "Trail Scanner").
- Tokens en `:root` de `src/index.css`.

## 8. Próximos pasos

1. Probar en terreno, en modo avión, la cámara, la IA y el GPS en Mirador Cuernos.
2. Juntar más fotos por especie (idealmente 20 o más, en distintas condiciones) y regenerar la galería.
3. Reentrenar YOLOv5 con las especies del listado que más se fotografían.
4. Cargar los GPX y listados del resto de los senderos del "Listado de Senderos".
5. Base de datos local (SQLite con `@capacitor-community/sqlite`) en lugar de `localStorage` para bitácoras grandes con fotos.
6. Mapas offline con teselas (MapLibre) si se necesita más que el trazado del sendero.
7. Backend para cuentas, sincronización y validación de avistamientos.
