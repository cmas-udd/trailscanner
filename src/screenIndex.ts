import type { Route } from "./store";

export const screenIndex: { group: string; items: { label: string; route: Route }[] }[] = [
  {
    group: "Acceso",
    items: [
      { label: "Splash", route: { name: "splash" } },
      { label: "Idioma", route: { name: "language" } },
      { label: "Iniciar sesión", route: { name: "login" } },
      { label: "Permisos", route: { name: "permissions" } },
    ],
  },
  {
    group: "Explorar",
    items: [
      { label: "Inicio", route: { name: "home" } },
      { label: "Explorar · lista", route: { name: "explore" } },
      { label: "Explorar · mapa", route: { name: "explore", view: "Mapa" } },
      { label: "Parque nacional", route: { name: "park", id: "torres-del-paine" } },
      { label: "Parque sin descargar", route: { name: "park", id: "bernardo-ohiggins" } },
      { label: "Recinto privado", route: { name: "park", id: "la-peninsula" } },
      { label: "Mis guías offline", route: { name: "downloads" } },
    ],
  },
  {
    group: "Sendero y especies",
    items: [
      { label: "Sendero", route: { name: "trail", id: "mirador-cuernos" } },
      { label: "Guía del sendero", route: { name: "guide", trailId: "mirador-cuernos" } },
      { label: "Catálogo de fauna", route: { name: "guide", group: "Fauna" } },
      { label: "Ficha de especie", route: { name: "species", id: "notro", trailId: "mirador-cuernos" } },
      { label: "Especie sensible", route: { name: "species", id: "huemul" } },
    ],
  },
  {
    group: "En terreno",
    items: [
      { label: "Recorrido activo", route: { name: "tracking" } },
      { label: "Cámara · IA", route: { name: "camera" } },
      { label: "Resultado IA", route: { name: "result" } },
      { label: "Nuevo avistamiento", route: { name: "sighting", speciesId: "orq-porcelana" } },
      { label: "Fin de recorrido", route: { name: "summary" } },
    ],
  },
  {
    group: "Bitácora y perfil",
    items: [
      { label: "Bitácora", route: { name: "journal" } },
      { label: "Detalle avistamiento", route: { name: "observation", id: "o3" } },
      { label: "Perfil", route: { name: "profile" } },
      { label: "Recorridos guardados", route: { name: "saved" } },
      { label: "Publicar recorrido", route: { name: "publish", id: "r2" } },
      { label: "Ranking", route: { name: "ranking" } },
      { label: "Fotos destacadas", route: { name: "highlights" } },
      { label: "Colaboradores", route: { name: "collaborators" } },
      { label: "Ajustes", route: { name: "settings" } },
    ],
  },
];
