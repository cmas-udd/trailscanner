import { miradorCuernos } from "./geo/miradorCuernos";

const asset = (file: string) => `${import.meta.env.BASE_URL}assets/${file}`;

export type Group = "Fauna" | "Flora" | "Fungi";
export type Freq = "Frecuente" | "Posible" | "Estacional" | "Rara";
/** Solo fotos propias del proyecto. Si una especie aun no tiene foto se muestra un icono de Elun. */
export type Img = { file: string; credit?: string } | { icon: Group };

/** Fotos de terreno del proyecto (public/assets/species), generadas con scripts/build_assets.py. */
export const speciesPhoto = (id: string): Img => ({ file: asset(`species/${id}.jpg`) });
const noPhoto = (group: Group): Img => ({ icon: group });

export const icons: Record<Group, string> = { Flora: asset("icons/flor.svg"), Fauna: asset("icons/huella.svg"), Fungi: asset("icons/hoja.svg") };
/** Foto de portada por defecto (propia). */
export const heroPhoto = asset("species/guanaco.jpg");

export type Species = {
  id: string;
  name: string;
  scientific: string;
  group: Group;
  kind: string;
  img: Img;
  status: string;
  tone: "ok" | "warn" | "danger";
  sensitive?: boolean;
  summary: string;
  features: string[];
  habitat: string;
  size: string;
  months: number[];
  similar: string[];
};

const allYear = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export const species: Species[] = [
  {
    id: "guanaco", name: "Guanaco", scientific: "Lama guanicoe", group: "Fauna", kind: "Mamífero",
    img: speciesPhoto("guanaco"), status: "Preocupación menor", tone: "ok",
    summary: "El camélido silvestre más grande de Sudamérica. Vive en manadas en la estepa y es la presa principal del puma.",
    features: ["Dorso café rojizo y vientre blanco", "Cabeza gris con orejas largas y erguidas", "Relincho agudo cuando detecta peligro"],
    habitat: "Estepa y matorral abierto", size: "1,1 m a la cruz", months: allYear, similar: ["huemul"],
  },
  {
    id: "condor", name: "Cóndor andino", scientific: "Vultur gryphus", group: "Fauna", kind: "Ave",
    img: noPhoto("Fauna"), status: "Casi amenazada", tone: "warn",
    summary: "Una de las aves voladoras más grandes del mundo. Planea sobre acantilados aprovechando las corrientes de aire.",
    features: ["Envergadura de hasta 3,2 m", "Collar de plumas blancas en el cuello", "Plumas primarias separadas como dedos en vuelo"],
    habitat: "Acantilados y cumbres", size: "3 m de envergadura", months: allYear, similar: [],
  },
  {
    id: "notro", name: "Notro o ciruelillo", scientific: "Embothrium coccineum", group: "Flora", kind: "Árbol",
    img: speciesPhoto("notro"), status: "Preocupación menor", tone: "ok",
    summary: "Árbol nativo que se cubre de flores rojas tubulares en primavera. Es muy visitado por el picaflor chico.",
    features: ["Flores rojas tubulares en racimos", "Hojas lanceoladas verde intenso", "Frutos en cápsula leñosa"],
    habitat: "Borde de bosque y matorral", size: "Hasta 10 m", months: [10, 11, 12, 1], similar: ["chilco"],
  },
  {
    id: "carpintero", name: "Carpintero negro", scientific: "Campephilus magellanicus", group: "Fauna", kind: "Ave",
    img: noPhoto("Fauna"), status: "Preocupación menor", tone: "ok",
    summary: "El carpintero más grande de Sudamérica. Su golpeteo doble se escucha a distancia en el bosque de lenga.",
    features: ["Macho con cabeza roja y copete", "Cuerpo negro con franja blanca en las alas", "Golpeteo doble y fuerte en troncos"],
    habitat: "Bosque de lenga y coigüe", size: "38 cm", months: allYear, similar: [],
  },
  {
    id: "calafate", name: "Calafate", scientific: "Berberis microphylla", group: "Flora", kind: "Arbusto",
    img: noPhoto("Flora"), status: "Preocupación menor", tone: "ok",
    summary: "Arbusto espinoso de flores amarillas. Sus bayas azul oscuro son un símbolo de la Patagonia.",
    features: ["Espinas triples en los tallos", "Flores amarillas pequeñas en primavera", "Bayas azul oscuro en verano"],
    habitat: "Estepa y borde de bosque", size: "Hasta 2 m", months: [11, 12, 1, 2, 3], similar: [],
  },
  {
    id: "cachana", name: "Cachaña", scientific: "Enicognathus ferrugineus", group: "Fauna", kind: "Ave",
    img: noPhoto("Fauna"), status: "Preocupación menor", tone: "ok",
    summary: "El loro más austral del mundo. Se mueve en bandadas ruidosas entre las copas del bosque.",
    features: ["Plumaje verde con barras oscuras", "Mancha rojiza en vientre y cola", "Vuelo en bandada con chillidos"],
    habitat: "Bosque de lenga y ñirre", size: "35 cm", months: allYear, similar: [],
  },
  {
    id: "huemul", name: "Huemul", scientific: "Hippocamelus bisulcus", group: "Fauna", kind: "Mamífero",
    img: noPhoto("Fauna"), status: "En peligro", tone: "danger", sensitive: true,
    summary: "Ciervo nativo y emblema de Chile. Quedan pocos ejemplares, por eso Trail Scanner nunca muestra su ubicación exacta.",
    features: ["Pelaje café grisáceo y denso", "Machos con astas bifurcadas", "Marca oscura en forma de Y en el rostro"],
    habitat: "Bosque andino y laderas altas", size: "90 cm a la cruz", months: allYear, similar: ["guanaco"],
  },
  {
    id: "puma", name: "Puma", scientific: "Puma concolor", group: "Fauna", kind: "Mamífero",
    img: noPhoto("Fauna"), status: "Preocupación menor", tone: "ok", sensitive: true,
    summary: "Gran felino de la Patagonia. Evita a las personas: si lo ves, mantén la calma, no corras y hazte ver grande.",
    features: ["Pelaje uniforme café grisáceo", "Cola larga con punta oscura", "Huellas redondas sin marcas de garras"],
    habitat: "Estepa, roqueríos y bosque", size: "Hasta 2,4 m con cola", months: allYear, similar: ["culpeo"],
  },
  {
    id: "zapatito", name: "Zapatito de la virgen", scientific: "Calceolaria uniflora", group: "Flora", kind: "Hierba",
    img: speciesPhoto("zapatito"), status: "Preocupación menor", tone: "ok",
    summary: "Pequeña flor de la estepa. Su labio blanco atrae a las aves que la polinizan.",
    features: ["Flor amarilla con forma de zapatito", "Labio blanco y carnoso", "Planta baja en suelo pedregoso"],
    habitat: "Estepa pedregosa", size: "10 cm", months: [11, 12, 1], similar: ["capachito"],
  },
  {
    id: "chilco", name: "Chilco", scientific: "Fuchsia magellanica", group: "Flora", kind: "Arbusto",
    img: noPhoto("Flora"), status: "Preocupación menor", tone: "ok",
    summary: "Arbusto de flores colgantes rojas y moradas que crece junto a quebradas y cursos de agua.",
    features: ["Flores colgantes rojas con pétalos morados", "Hojas opuestas con borde dentado", "Crece cerca del agua"],
    habitat: "Quebradas húmedas", size: "Hasta 3 m", months: [12, 1, 2, 3], similar: ["notro"],
  },
  {
    id: "dihuene", name: "Dihueñe", scientific: "Cyttaria darwinii", group: "Fungi", kind: "Hongo",
    img: noPhoto("Fungi"), status: "Preocupación menor", tone: "ok",
    summary: "Hongo que crece sobre ramas de Nothofagus formando esferas anaranjadas con alvéolos.",
    features: ["Esferas anaranjadas con alvéolos", "Crece sobre ramas de ñirre y lenga", "Provoca nudos en la madera"],
    habitat: "Bosque de Nothofagus", size: "2 a 4 cm", months: [10, 11, 12], similar: [],
  },
  {
    id: "culpeo", name: "Zorro culpeo", scientific: "Lycalopex culpaeus", group: "Fauna", kind: "Mamífero",
    img: noPhoto("Fauna"), status: "Preocupación menor", tone: "ok",
    summary: "El zorro más grande de Chile. Suele recorrer los senderos al amanecer y al atardecer.",
    features: ["Cabeza y patas rojizas", "Dorso gris y cola espesa de punta negra", "Orejas grandes y triangulares"],
    habitat: "Estepa y matorral", size: "1,2 m con cola", months: allYear, similar: ["puma"],
  },
];

const flora = (
  id: string, name: string, scientific: string, kind: string, summary: string, features: string[], habitat: string, size: string, months: number[],
): Species => ({ id, name, scientific, group: "Flora", kind, img: speciesPhoto(id), status: "Preocupación menor", tone: "ok", summary, features, habitat, size, months, similar: [] });

const TBC = "Identificación por confirmar";

species.push(
  flora("siete-camisas", "Siete camisas", "Escallonia rubra", "Arbusto", "Arbusto nativo de flores tubulares rojo intenso. Sus hojas brillantes y aromáticas tienen el borde aserrado.", ["Flores tubulares rojas o fucsias en racimos", "Hojas pequeñas, brillantes y dentadas", "Ramas jóvenes algo pegajosas"], "Borde de bosque y matorral", "1 a 3 m", [12, 1, 2]),
  flora("siete-males", "Siete males", "Valeriana carnosa", "Hierba", "Valeriana de hojas carnosas y grisáceas. Sus flores pequeñas, blancas o rosadas, se agrupan en la punta del tallo. También se le llama nancú-lahuén.", ["Flores diminutas en cabezuela densa", "Tonos blancos y rosados", "Hojas gruesas y carnosas"], "Praderas y matorral bajo", "20 a 40 cm", [11, 12, 1]),
  flora("arjona", "Teen", "Arjona patagonica", "Hierba", "Pequeña planta de flores blancas en forma de estrella. Sus tubérculos eran consumidos por pueblos originarios.", ["Flores blancas de cinco puntas", "Centro oscuro en cada flor", "Crece baja en suelos arenosos"], "Estepa y suelos arenosos", "5 a 15 cm", [11, 12, 1]),
  flora("arvejilla", "Arvejilla", "Lathyrus nervosus", "Trepadora", "Leguminosa trepadora de flores violetas que se apoya en arbustos mediante zarcillos.", ["Flor violeta con forma de arveja", "Zarcillos en la punta de las hojas", "Se enreda en otros arbustos"], "Matorral y borde de bosque", "Hasta 1 m", [12, 1, 2]),
  flora("azorella", "Leña de piedra", "Azorella monantha", "Planta en cojín", "Forma cojines compactos y duros que resisten el viento. En verano se cubre de flores amarillas.", ["Cojín denso y firme al tacto", "Hojas diminutas y apretadas", "Flores amarillas pequeñas en verano"], "Estepa alta y zonas expuestas", "Cojines de hasta 1 m", [11, 12, 1]),
  flora("blanquita", "Blanquita", "Hypochaeris incana", "Hierba", "Compuesta de flores blancas con lígulas finas y estilos rojizos muy visibles.", ["Pétalos blancos y estrechos", "Estambres rojizos", "Crece aislada entre pastos"], "Praderas", "10 a 25 cm", [11, 12]),
  flora("calafate-enano", "Calafate enano", "Berberis empetrifolia", "Arbusto", "Calafate rastrero de hojas finas y espinas. Sus flores amarillas dan paso a pequeños frutos negros.", ["Arbusto bajo y espinoso", "Hojas angostas como agujas", "Flores amarillas solitarias"], "Estepa y laderas pedregosas", "Hasta 40 cm", [10, 11, 12]),
  flora("campanilla", "Campanilla", "Olsynium biflorum", "Hierba", "Flor blanca de seis tépalos que crece en praderas y laderas abiertas, muchas veces junto a lagos.", ["Seis tépalos blancos", "Centro amarillo", "Hojas largas como pasto"], "Praderas y laderas", "10 a 30 cm", [11, 12, 1]),
  flora("capachito", "Capachito", "Calceolaria biflora", "Hierba", "Pariente del zapatito. Sus flores amarillas en forma de bolsa crecen de a dos en cada tallo.", ["Flores amarillas en forma de bolsa", "Dos flores por tallo", "Puntos rojizos en el interior"], "Praderas y estepa", "15 a 30 cm", [11, 12, 1]),
  flora("cerastium", "Oreja de ratón", "Cerastium arvense", "Hierba", "Pequeña hierba de flores blancas con pétalos partidos que forma manchas en praderas y bordes de sendero.", ["Cinco pétalos blancos hendidos", "Centro amarillo verdoso", "Crece en grupos densos"], "Praderas y bordes de sendero", "10 a 20 cm", [11, 12, 1]),
  flora("chaura", "Chaura", "Gaultheria mucronata", "Arbusto", "Arbusto de flores blancas en forma de campana y frutos carnosos rosados o blancos.", ["Flores blancas acampanadas y colgantes", "Hojas pequeñas, duras y puntiagudas", "Frutos rosados o blancos en otoño"], "Bosque y matorral", "Hasta 1,5 m", [11, 12, 1]),
  flora("chinita", "Chinita dorada", "Adesmia pumila", "Hierba", "Leguminosa baja de flores amarillas con líneas rojizas que guían a los insectos hacia el néctar.", ["Flor amarilla tipo arveja", "Líneas rojizas en el pétalo superior", "Crece pegada al suelo"], "Praderas y estepa", "10 a 20 cm", [11, 12]),
  flora("estrellita", "Estrellita", "Perezia recurvata", "Hierba", "Pequeña compuesta de flores azul violáceo que se abren como una estrella entre arbustos y pastos.", ["Lígulas azul violáceo", "Centro claro", "Hojas angostas y rígidas"], "Matorral y borde de bosque", "10 a 20 cm", [10, 11, 12]),
  flora("flor-viento", "Flor del viento", "Anemone multifida", "Hierba", "Anémona de flores blancas o crema y hojas muy divididas que se mece con el viento patagónico.", ["Flor blanca o crema con muchos estambres", "Hojas profundamente divididas", "Tallos pilosos"], "Estepa y praderas", "15 a 40 cm", [11, 12, 1]),
  flora("geranio", "Geranio", "Geranium sp.", "Hierba", "Geranio nativo de flores lila con venas más oscuras.", ["Cinco pétalos lila o rosados", "Venas oscuras en los pétalos", "Hojas redondeadas y lobuladas"], "Praderas húmedas y bosque", "10 a 30 cm", [12, 1, 2]),
  flora("cuncuna", "Hierba de la cuncuna", "Phacelia secunda", "Hierba", "Sus inflorescencias se enrollan como una cuncuna. Tiene flores blanquecinas con estambres largos.", ["Flores blanquecinas en espiral", "Estambres largos y sobresalientes", "Hojas pilosas"], "Laderas pedregosas", "20 a 40 cm", [11, 12, 1]),
  flora("mata-barrosa", "Mata barrosa", "Mulinum spinosum", "Arbusto", "Arbusto espinoso en forma de cojín, típico de la estepa. Sus flores amarillas forman pequeñas umbelas.", ["Hojas divididas terminadas en espina", "Forma de cojín redondeado", "Flores amarillas en umbelas"], "Estepa", "Hasta 1 m", [11, 12, 1]),
  flora("nudito", "Nudito o huesito", "Astragalus palenae", "Hierba", "Leguminosa de flores lila y blancas que crece entre pastos y arbustos.", ["Flores tipo arveja lila y blanco", "Hojas compuestas", "Crece agrupada"], "Praderas y matorral", "15 a 40 cm", [12, 1]),
  flora("orq-porcelana", "Orquídea de porcelana", "Chloraea magellanica", "Orquídea", "Orquídea terrestre de pétalos blancos con venas verdes, como porcelana pintada.", ["Pétalos blancos con red de venas verdes", "Labio con flecos", "Crece en praderas y borde de bosque"], "Praderas y bosque abierto", "20 a 50 cm", [11, 12, 1]),
  flora("orq-verde-limon", "Orquídea verde limón", "Gavilea supralabellata", "Orquídea", "Orquídea terrestre de flores amarillo verdoso agrupadas en espiga.", ["Espiga de flores amarillas", "Hojas basales anchas", "Labio con pliegues"], "Estepa y praderas", "20 a 40 cm", [11, 12]),
  flora("siempreviva", "Siempreviva", "Armeria maritima", "Hierba", "Forma matas bajas con cabezuelas rosadas sobre tallos delgados.", ["Cabezuelas redondas rosadas", "Hojas finas en roseta", "Tallo floral sin hojas"], "Estepa y costas", "10 a 30 cm", [11, 12, 1]),
  flora("baccharis", "Bacaris", "Baccharis patagonica", "Arbusto", "Arbusto rastrero de hojas pequeñas que forma matas sobre el suelo.", ["Hojas pequeñas, duras y dentadas", "Cabezuelas blanquecinas", "Crece rastrero"], "Estepa y matorral", "Hasta 30 cm", [12, 1, 2]),
  flora("cadillo", "Cadillo", "Acaena magellanica", "Hierba", "Sus frutos espinosos se pegan a la ropa y al pelaje, y así dispersan la planta.", ["Cabezuelas globosas rojizas", "Hojas compuestas y dentadas", "Frutos con espinas en gancho"], "Praderas y bordes de sendero", "10 a 30 cm", [12, 1, 2]),
  flora("don-diego", "Don Diego de la noche", "Oenothera magellanica", "Hierba", "Sus grandes flores amarillas se abren al atardecer.", ["Cuatro pétalos amarillos grandes", "Se abre al atardecer", "Crece en suelos arenosos"], "Estepa y arenales", "10 a 30 cm", [12, 1, 2]),
  flora("paramela", "Paramela", "Adesmia boronioides", "Arbusto", "Arbusto aromático y resinoso de flores amarillas, usado tradicionalmente como planta medicinal.", ["Flores amarillas tipo arveja", "Hojas pegajosas y aromáticas", "Arbusto muy ramificado"], "Estepa y laderas", "Hasta 1,5 m", [11, 12, 1]),
  flora("purpurea", "Purpúrea", "Leucheria purpurea", "Hierba", "Flor magenta intensa con centro claro que destaca entre los pastos.", ["Flores magenta", "Centro claro", "Planta baja"], "Praderas y estepa", "5 a 15 cm", [12, 1]),
  flora("viola-bosque", "Viola del bosque", "Viola reichei", "Hierba", "Violeta nativa de pétalos amarillos con finas líneas oscuras que crece en el sotobosque.", ["Cinco pétalos amarillos", "Líneas oscuras en el centro", "Hojas acorazonadas"], "Bosque y praderas", "5 a 15 cm", [10, 11, 12]),
);

const extra = (
  id: string, name: string, scientific: string, group: Group, kind: string, summary: string, features: string[], habitat: string, size: string, months: number[],
): Species => ({ id, name, scientific, group, kind, img: noPhoto(group), status: "Preocupación menor", tone: "ok", summary, features, habitat, size, months, similar: [] });

// Especies que reconoce el modelo entrenado (floresypumas) y especies del listado de Mirador Cuernos sin foto propia todavía.
species.push(
  extra("amancay", "Amancay", "Alstroemeria sp. (por confirmar)", "Flora", "Hierba", "Alstroemeria de flores amarillas con pintas oscuras en los tépalos superiores. Clase \"astroemeria\" del modelo entrenado.", ["Seis tépalos amarillos", "Pintas y líneas oscuras en el centro", "Crece en suelos pedregosos"], "Estepa y laderas pedregosas", "20 a 40 cm", [11, 12, 1]),
  extra("gota-de-sangre", "Gota de sangre", TBC, "Flora", "Hierba", "Flores tubulares rojas y colgantes entre hojas verdes. Clase \"gotadesangre\" del modelo entrenado.", ["Flores rojas tubulares y colgantes", "Borde de la flor algo abierto", "Hojas verdes y brillantes"], "Bosque y matorral húmedo", "Por confirmar", [12, 1, 2]),
  extra("orq-litoral", "Orquídea del litoral", "Gavilea sp. (por confirmar)", "Flora", "Orquídea", "Orquídea terrestre de flores amarillas con el labelo marcado por líneas oscuras. Clase \"orqLitoral\" del modelo entrenado.", ["Flores amarillas en espiga", "Labelo con líneas oscuras", "Hojas basales"], "Praderas y matorral abierto", "20 a 40 cm", [11, 12, 1]),
  extra("zarzaparrilla", "Zarzaparrilla", "Ribes sp.", "Flora", "Arbusto", "Arbusto del listado de Mirador Cuernos. Ficha y foto propia en preparación.", ["Arbusto ramificado", "Hojas lobuladas", "Frutos pequeños en racimo"], "Matorral", "Por confirmar", [11, 12, 1, 2]),
  extra("lenadura", "Leñadura o maitén", "Maytenus magellanica", "Flora", "Arbusto", "Arbusto o árbol pequeño de hojas duras y dentadas, del listado de Mirador Cuernos. Foto propia en preparación.", ["Hojas coriáceas con borde dentado", "Flores pequeñas y rojizas", "Ramas densas"], "Matorral y borde de bosque", "Hasta 5 m", [10, 11, 12]),
  extra("caiquen", "Caiquén", "Chloephaga picta", "Fauna", "Ave", "Ganso silvestre que pasta en praderas y orillas. Ficha y foto propia en preparación.", ["Macho blanco con barras negras", "Hembra café rojiza", "Anda en parejas o grupos"], "Praderas y orillas de lagos", "65 cm", allYear),
);

export type Trail = {
  id: string;
  parkId: string;
  name: string;
  img: Img;
  km: number;
  hours: number;
  difficulty: "Fácil" | "Moderado" | "Difícil";
  /** Desnivel en metros; null si aún no se conoce. */
  climb: number | null;
  habitats: string[];
  description: string;
  path: string;
  waypoints: { name: string; at: number }[];
  species: [string, Freq][];
  /** Trazado real (GPX) con caminos cercanos del KMZ y puntos de interés. */
  geo?: { context: readonly string[]; pois: readonly { name: string; x: number; y: number }[]; line: readonly (readonly number[])[] };
};

export const trails: Trail[] = [
  {
    // Piloto con datos reales: GPX del equipo, POIs y caminos del KMZ, especies del listado "1-Mirador Cuernos".
    id: "mirador-cuernos", parkId: "torres-del-paine", name: "Mirador Cuernos y Salto Grande", img: speciesPhoto("notro"),
    km: miradorCuernos.km, hours: miradorCuernos.hours, difficulty: "Fácil", climb: miradorCuernos.climb, habitats: ["Estepa", "Matorral", "Ribera lacustre"],
    description: `Desde Pudeto pasa por el Salto Grande y llega al mirador frente a los Cuernos del Paine, junto al lago Nordenskjöld. ${miradorCuernos.km.toFixed(1).replace(".", ",")} km por tramo según el GPX del equipo (ida y vuelta, ${(miradorCuernos.km * 2).toFixed(1).replace(".", ",")} km).`,
    path: miradorCuernos.path,
    waypoints: [...miradorCuernos.waypoints],
    geo: { context: miradorCuernos.context, pois: miradorCuernos.pois, line: miradorCuernos.line },
    species: [
      ["flor-viento", "Frecuente"], ["viola-bosque", "Estacional"], ["purpurea", "Estacional"], ["calafate-enano", "Frecuente"], ["cuncuna", "Frecuente"],
      ["notro", "Estacional"], ["siete-males", "Estacional"], ["siempreviva", "Estacional"], ["zarzaparrilla", "Posible"], ["paramela", "Frecuente"],
      ["capachito", "Estacional"], ["arvejilla", "Estacional"], ["cerastium", "Frecuente"], ["cadillo", "Frecuente"], ["chaura", "Frecuente"],
      ["azorella", "Frecuente"], ["campanilla", "Estacional"], ["mata-barrosa", "Frecuente"], ["nudito", "Posible"], ["lenadura", "Posible"],
      ["baccharis", "Frecuente"], ["zapatito", "Estacional"], ["siete-camisas", "Estacional"], ["arjona", "Estacional"], ["don-diego", "Estacional"],
      ["orq-porcelana", "Estacional"], ["geranio", "Posible"], ["orq-verde-limon", "Estacional"], ["chinita", "Estacional"], ["blanquita", "Estacional"],
      ["estrellita", "Estacional"], ["calafate", "Frecuente"], ["guanaco", "Frecuente"], ["caiquen", "Posible"], ["puma", "Rara"],
    ],
  },
  {
    id: "base-torres", parkId: "torres-del-paine", name: "Base Torres", img: speciesPhoto("notro"),
    km: 20.4, hours: 8, difficulty: "Difícil", climb: 1050, habitats: ["Estepa", "Bosque de lenga", "Morrena"],
    description: "El ascenso clásico hasta la laguna al pie de las Torres. Cruza estepa, bosque de lenga y un tramo final de morrena.",
    path: "M36 172 C 78 160, 92 128, 132 118 S 192 96, 210 74 S 258 44, 316 28",
    waypoints: [{ name: "Inicio", at: 0 }, { name: "Paso de los Vientos", at: 0.22 }, { name: "Refugio Chileno", at: 0.46 }, { name: "Campamento Torres", at: 0.8 }, { name: "Mirador Base Torres", at: 1 }],
    species: [["guanaco", "Frecuente"], ["condor", "Frecuente"], ["calafate", "Frecuente"], ["notro", "Estacional"], ["carpintero", "Posible"], ["cachana", "Posible"], ["zapatito", "Estacional"], ["chilco", "Estacional"], ["dihuene", "Estacional"], ["culpeo", "Posible"], ["puma", "Rara"], ["huemul", "Rara"], ["chaura", "Frecuente"], ["cadillo", "Frecuente"], ["siete-camisas", "Estacional"], ["orq-porcelana", "Estacional"], ["capachito", "Estacional"], ["flor-viento", "Posible"], ["geranio", "Posible"], ["viola-bosque", "Posible"], ["baccharis", "Posible"], ["paramela", "Posible"]],
  },
  {
    id: "glaciar-grey", parkId: "torres-del-paine", name: "Glaciar Grey", img: speciesPhoto("chaura"),
    km: 11, hours: 3.5, difficulty: "Moderado", climb: 420, habitats: ["Bosque de lenga", "Ribera lacustre"],
    description: "Sendero junto al lago Grey hasta el mirador del glaciar, con témpanos y bosque nativo.",
    path: "M30 58 C 80 70, 110 108, 150 120 S 232 150, 324 168",
    waypoints: [{ name: "Guardería Grey", at: 0 }, { name: "Mirador Lago Grey", at: 0.5 }, { name: "Mirador Glaciar", at: 1 }],
    species: [["carpintero", "Frecuente"], ["cachana", "Frecuente"], ["chilco", "Estacional"], ["dihuene", "Estacional"], ["notro", "Posible"], ["huemul", "Rara"], ["chaura", "Frecuente"], ["campanilla", "Estacional"], ["arvejilla", "Estacional"], ["estrellita", "Estacional"], ["siete-camisas", "Estacional"], ["geranio", "Posible"], ["cerastium", "Posible"]],
  },
  {
    id: "laguna-azul", parkId: "torres-del-paine", name: "Laguna Azul", img: speciesPhoto("guanaco"),
    km: 2.5, hours: 1, difficulty: "Fácil", climb: 60, habitats: ["Estepa", "Ribera lacustre"],
    description: "Paseo corto alrededor de la laguna, ideal para observar guanacos y aves con vista a las Torres.",
    path: "M60 150 C 110 118, 160 160, 200 120 S 280 90, 302 110",
    waypoints: [{ name: "Camping Laguna Azul", at: 0 }, { name: "Mirador", at: 1 }],
    species: [["guanaco", "Frecuente"], ["calafate", "Frecuente"], ["zapatito", "Estacional"], ["culpeo", "Posible"], ["condor", "Posible"], ["mata-barrosa", "Frecuente"], ["calafate-enano", "Frecuente"], ["azorella", "Posible"], ["arjona", "Estacional"], ["siempreviva", "Estacional"], ["don-diego", "Estacional"], ["orq-verde-limon", "Estacional"], ["cerastium", "Posible"], ["cuncuna", "Posible"], ["purpurea", "Posible"]],
  },
  {
    id: "valle-frances", parkId: "torres-del-paine", name: "Valle del Francés", img: speciesPhoto("flor-viento"),
    km: 19, hours: 7, difficulty: "Difícil", climb: 900, habitats: ["Bosque de lenga", "Valle glaciar"],
    description: "Uno de los valles más espectaculares del parque, rodeado de paredes de granito y glaciares colgantes.",
    path: "M40 180 C 90 160, 120 130, 160 120 S 200 62, 240 42 S 300 30, 322 20",
    waypoints: [{ name: "Refugio Paine Grande", at: 0 }, { name: "Mirador Francés", at: 0.6 }, { name: "Mirador Británico", at: 1 }],
    species: [["carpintero", "Frecuente"], ["condor", "Posible"], ["notro", "Estacional"], ["dihuene", "Estacional"], ["puma", "Rara"], ["siete-males", "Estacional"], ["blanquita", "Estacional"], ["chinita", "Estacional"], ["nudito", "Posible"], ["campanilla", "Estacional"], ["flor-viento", "Posible"]],
  },
  {
    id: "mirador-condor", parkId: "torres-del-paine", name: "Mirador Cóndor", img: speciesPhoto("mata-barrosa"),
    km: 1, hours: 0.75, difficulty: "Moderado", climb: 180, habitats: ["Estepa", "Roquerío"],
    description: "Ascenso corto hasta un mirador donde los cóndores planean sobre el lago Pehoé.",
    path: "M120 172 C 150 142, 170 122, 190 100 S 230 70, 240 48",
    waypoints: [{ name: "Guardería Pehoé", at: 0 }, { name: "Mirador Cóndor", at: 1 }],
    species: [["condor", "Frecuente"], ["guanaco", "Posible"], ["calafate", "Frecuente"], ["zapatito", "Estacional"], ["mata-barrosa", "Frecuente"], ["azorella", "Frecuente"], ["cuncuna", "Posible"], ["paramela", "Posible"], ["calafate-enano", "Frecuente"], ["siempreviva", "Estacional"]],
  },
  {
    id: "glaciar-serrano", parkId: "bernardo-ohiggins", name: "Glaciar Serrano", img: speciesPhoto("siete-camisas"),
    km: 4, hours: 1.5, difficulty: "Fácil", climb: 80, habitats: ["Bosque siempreverde", "Morrena"],
    description: "Sendero por bosque húmedo hasta la laguna frente al glaciar Serrano. Acceso solo en embarcación.",
    path: "M40 122 C 100 100, 160 140, 220 110 S 290 90, 320 80",
    waypoints: [{ name: "Muelle", at: 0 }, { name: "Laguna del glaciar", at: 1 }],
    species: [["chilco", "Frecuente"], ["carpintero", "Posible"], ["dihuene", "Estacional"], ["cachana", "Posible"], ["siete-camisas", "Estacional"], ["chaura", "Frecuente"], ["arvejilla", "Posible"]],
  },
  {
    id: "la-barrosa", parkId: "la-peninsula", name: "Sendero La Barrosa", img: speciesPhoto("cadillo"),
    km: 6.5, hours: 2.5, difficulty: "Moderado", climb: 310, habitats: ["Bosque de lenga", "Pradera"],
    description: "Circuito por bosque de lenga y praderas de la estancia, con vistas al fiordo Última Esperanza.",
    path: "M50 160 C 100 120, 150 150, 200 110 S 270 62, 310 70",
    waypoints: [{ name: "Casco de la estancia", at: 0 }, { name: "Mirador del fiordo", at: 1 }],
    species: [["guanaco", "Frecuente"], ["calafate", "Frecuente"], ["culpeo", "Posible"], ["dihuene", "Estacional"], ["huemul", "Rara"], ["orq-porcelana", "Estacional"], ["mata-barrosa", "Frecuente"], ["cadillo", "Frecuente"], ["cuncuna", "Posible"]],
  },
];

export type Park = {
  id: string;
  name: string;
  kind: "protegido" | "privado";
  region: string;
  img: Img;
  sizeMb: number;
  description: string;
  activities: string[];
  speciesCount: number;
  center: [number, number];
  mapPos: [number, number];
  code?: string;
};

export const parks: Park[] = [
  {
    id: "torres-del-paine", name: "Parque Nacional Torres del Paine", kind: "protegido", region: "Magallanes",
    img: speciesPhoto("guanaco"), sizeMb: 412, speciesCount: 46, center: [-50.94, -73.0], mapPos: [42, 30],
    description: "Reserva de la biósfera con macizos de granito, glaciares, estepa y bosques de lenga.",
    activities: ["Trekking", "Fauna", "Navegación", "Camping"],
  },
  {
    id: "bernardo-ohiggins", name: "Parque Nacional Bernardo O'Higgins", kind: "protegido", region: "Magallanes y Aysén",
    img: speciesPhoto("campanilla"), sizeMb: 286, speciesCount: 31, center: [-51.33, -73.13], mapPos: [22, 52],
    description: "El parque más grande de Chile: campos de hielo, fiordos y bosque siempreverde.",
    activities: ["Navegación", "Trekking", "Glaciares"],
  },
  {
    id: "la-peninsula", name: "Estancia La Península", kind: "privado", region: "Última Esperanza",
    img: speciesPhoto("orq-porcelana"), sizeMb: 94, speciesCount: 22, center: [-51.6, -72.65], mapPos: [62, 66],
    description: "Recinto privado asociado a Trail Scanner. Requiere código de acceso entregado al reservar tu visita.",
    activities: ["Trekking", "Cabalgata", "Fauna"], code: "PENINSULA",
  },
];

export const ranking = [
  { name: "Francisca", count: 342 }, { name: "Rafael", count: 318 }, { name: "Manuel", count: 287 },
  { name: "Javiera", count: 241 }, { name: "Daniel", count: 198 }, { name: "Mariel", count: 176 },
  { name: "Camila", count: 152 }, { name: "Fernando", count: 131 },
];

export const collaborators = [
  { name: "Universidad del Desarrollo", role: "Investigación y diseño" },
  { name: "INIA", role: "Datos de flora y fungi" },
  { name: "Reserva Cerro Paine", role: "Recinto asociado" },
  { name: "Gobierno de Chile", role: "Apoyo institucional" },
];

export const months = ["E", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

export const getSpecies = (id: string) => species.find((s) => s.id === id)!;
export const getTrail = (id: string) => trails.find((t) => t.id === id)!;
export const getPark = (id: string) => parks.find((p) => p.id === id)!;
export const parkTrails = (parkId: string) => trails.filter((t) => t.parkId === parkId);

export function formatDuration(hours: number) {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
}

// Species totals per park come from the trails' species lists.
for (const park of parks) {
  park.speciesCount = new Set(trails.filter((t) => t.parkId === park.id).flatMap((t) => t.species.map(([id]) => id))).size;
}
