import { useState } from "react";
import {
  BadgeCheck, BookMarked, BookOpen, Bug, ChevronRight, CloudUpload, Code2, Crown, Download, Globe, HandHeart, HardDrive, ImageIcon, Languages, LogOut,
  MapPin, RefreshCw, Route as RouteIcon, RotateCcw, Settings, Star, Timer, Trash2, Users, Wifi, WifiOff,
} from "lucide-react";
import { collaborators, getSpecies, getTrail, ranking, species as allSpecies, trails, type Group } from "../data";
import { formatClock, formatDate, useApp, type Observation, type Route } from "../store";
import { screenIndex } from "../screenIndex";
import { fuentesGuias } from "../guia";
import { Illustration, Photo, SectionHead, Segmented, Sheet, TopBar, TrailMap } from "../ui";

const statusLabel: Record<Observation["status"], string> = { validada: "Validada", confirmada: "Confirmada", "sin-confirmar": "Por confirmar", corregida: "Corregida por ti", descartada: "IA descartada" };
const statusTone: Record<Observation["status"], string> = { validada: "ok", confirmada: "info", "sin-confirmar": "warn", corregida: "info", descartada: "warn" };

export function Journal() {
  const { state, push } = useApp();
  const [view, setView] = useState<"Avistamientos" | "Colección">("Avistamientos");
  const [group, setGroup] = useState<"Todas" | Group>("Todas");
  const seen = new Set(state.observations.map((o) => o.speciesId));
  const validated = state.observations.filter((o) => o.status === "validada").length;
  const pending = state.observations.filter((o) => o.status !== "validada").length;
  const list = [...state.observations]
    .filter((o) => group === "Todas" || getSpecies(o.speciesId).group === group)
    .sort((a, b) => b.date - a.date);
  const collection = allSpecies.filter((s) => group === "Todas" || s.group === group);

  return (
    <div className="screen has-tabs">
      <TopBar title="Mi bitácora" sub="Guardada en este teléfono" />
      <main className="pad">
        <section className="journal-hero">
          <p className="eyebrow">Registro personal</p>
          <h1>{seen.size} especies observadas</h1>
          <div className="journal-hero__stats">
            <span><strong>{state.observations.length}</strong><small>Avistamientos</small></span>
            <span><strong>{new Set(state.observations.map((o) => o.trailId)).size}</strong><small>Senderos</small></span>
            <span><strong>{validated}</strong><small>Validadas</small></span>
          </div>
        </section>
        {pending > 0 && (
          <div className="sync-note"><CloudUpload size={17} /><span>{pending} avistamiento{pending > 1 ? "s" : ""} se validará{pending > 1 ? "n" : ""} al sincronizar con señal</span></div>
        )}
        <Segmented options={["Avistamientos", "Colección"] as const} value={view} onChange={setView} />
        <div className="chips chips--scroll">
          {(["Todas", "Fauna", "Flora", "Fungi"] as const).map((g) => (
            <button key={g} className={`chip chip--select ${group === g ? "is-on" : ""}`} onClick={() => setGroup(g)}>{g}</button>
          ))}
        </div>

        {view === "Avistamientos" ? (
          list.length ? (
            <div className="list-card">
              {list.map((o) => {
                const s = getSpecies(o.speciesId);
                return (
                  <button key={o.id} className="obs-row" onClick={() => push({ name: "observation", id: o.id })}>
                    <Photo img={s.img} src={o.photo} className="obs-row__photo obs-row__photo--lg" />
                    <span><strong>{s.name}</strong><em>{s.scientific}</em><small><MapPin size={12} />{getTrail(o.trailId).name} · {formatDate(o.date)}</small></span>
                    <span className={`chip status--${statusTone[o.status]}`}>{statusLabel[o.status]}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="empty-card">
              <Illustration><BookOpen size={28} /></Illustration>
              <strong>Aún no hay avistamientos</strong>
              <p>Fotografía una especie y la IA del teléfono te ayudará a identificarla.</p>
              <button className="btn btn--primary btn--sm" onClick={() => push({ name: "camera" })}>Identificar especie</button>
            </div>
          )
        ) : (
          <>
            <p className="muted small">{collection.filter((s) => seen.has(s.id)).length} de {collection.length} especies descubiertas</p>
            <div className="species-grid species-grid--3">
              {collection.map((s) => (
                <button key={s.id} className={`species-card ${seen.has(s.id) ? "" : "is-locked"}`} onClick={() => push({ name: "species", id: s.id })}>
                  <Photo img={s.img} className="species-card__photo species-card__photo--sm" />
                  <span><strong>{seen.has(s.id) ? s.name : "Por descubrir"}</strong></span>
                </button>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export function ObservationScreen({ id }: { id: string }) {
  const { state, update, back, push, notify } = useApp();
  const [confirm, setConfirm] = useState(false);
  const o = state.observations.find((x) => x.id === id);
  if (!o) {
    return (
      <div className="screen has-tabs">
        <TopBar title="Avistamiento" />
        <p className="empty-text pad">Este avistamiento ya no existe.</p>
      </div>
    );
  }
  const s = getSpecies(o.speciesId);
  return (
    <div className="screen has-tabs">
      <section className="cover cover--tall">
        <Photo img={s.img} src={o.photo} className="cover__photo" />
        <div className="shade shade--soft" />
        <TopBar over />
      </section>
      <main className="pad species-body">
        <div className="species-title">
          <div className="chips"><span className={`chip status--${statusTone[o.status]}`}>{statusLabel[o.status]}</span><span className="chip">IA {Math.round(o.confidence * 100)}%</span></div>
          <h1>{s.name}</h1>
          <em>{s.scientific}</em>
        </div>
        <div className="detail-list">
          <div><span>Fecha</span><strong>{new Date(o.date).toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" })}</strong></div>
          <div><span>Sendero</span><strong>{getTrail(o.trailId).name}</strong></div>
          <div><span>Individuos</span><strong>{o.count}</strong></div>
          <div><span>Estado</span><strong>{o.behavior}</strong></div>
          <div><span>Ubicación</span><strong>{o.approx ? "Aproximada (1 km)" : "Exacta · GPS"}</strong></div>
          <div><span>Compartir</span><strong>{o.shared === false ? "Privado" : "Con ciencia al sincronizar"}</strong></div>
        </div>
        {o.notes && <p className="note-box">“{o.notes}”</p>}
        <button className="btn btn--ghost" onClick={() => push({ name: "species", id: s.id })}>Ver ficha de la especie</button>
        <button className="btn btn--danger-ghost" onClick={() => setConfirm(true)}><Trash2 size={16} /> Eliminar avistamiento</button>
      </main>
      <Sheet open={confirm} onClose={() => setConfirm(false)} tone="center">
        <div className="dialog">
          <Illustration tone="orange"><Trash2 size={28} /></Illustration>
          <h3>¿Eliminar avistamiento?</h3>
          <p>Se borrará de tu bitácora en este teléfono.</p>
          <button className="btn btn--danger" onClick={() => {
            update((st) => ({ ...st, observations: st.observations.filter((x) => x.id !== id) }));
            notify("Avistamiento eliminado");
            back();
          }}>Eliminar</button>
          <button className="btn btn--ghost" onClick={() => setConfirm(false)}>Cancelar</button>
        </div>
      </Sheet>
    </div>
  );
}

function syncNow(update: ReturnType<typeof useApp>["update"]) {
  update((s) => ({
    ...s,
    routes: s.routes.map((r) => (r.state === "en-cola" ? { ...r, state: "publicada" } : r)),
    observations: s.observations.map((o) => (o.status === "confirmada" && o.shared !== false ? { ...o, status: "validada" } : o)),
  }));
}

export function Profile() {
  const { state, push, online, update, notify } = useApp();
  const km = state.routes.reduce((n, r) => n + r.km, 0);
  const queued = state.routes.filter((r) => r.state !== "publicada").length + state.observations.filter((o) => o.status === "confirmada").length;
  const menu: { icon: typeof Star; label: string; sub?: string; route: Route }[] = [
    { icon: RouteIcon, label: "Recorridos guardados", sub: `${state.routes.filter((r) => r.state === "local").length} sin publicar`, route: { name: "saved" } },
    { icon: ImageIcon, label: "Fotos destacadas", route: { name: "highlights" } },
    { icon: Crown, label: "Ranking", route: { name: "ranking" } },
    { icon: HardDrive, label: "Mis guías offline", route: { name: "downloads" } },
    { icon: Users, label: "Colaboradores", route: { name: "collaborators" } },
    { icon: Settings, label: "Ajustes", route: { name: "settings" } },
  ];
  return (
    <div className="screen has-tabs">
      <TopBar title="Perfil" right={<button className="round-btn" onClick={() => push({ name: "ranking" })} aria-label="Ranking"><Crown size={18} /></button>} />
      <main className="pad">
        <section className="profile-card">
          <span className="avatar">{state.userName.slice(0, 1).toUpperCase()}</span>
          <div>
            <h1>{state.userName}</h1>
            <p>Observador de la Patagonia · nivel 3</p>
          </div>
        </section>
        <div className="stat-row stat-row--4">
          <span><strong>{state.observations.length}</strong><small>Avistamientos</small></span>
          <span><strong>{new Set(state.observations.map((o) => o.speciesId)).size}</strong><small>Especies</small></span>
          <span><strong>{km.toFixed(0)}</strong><small>km</small></span>
          <span><strong>{state.routes.length}</strong><small>Recorridos</small></span>
        </div>
        <div className={`sync-card ${online ? "" : "sync-card--off"}`}>
          {online ? <Wifi size={20} /> : <WifiOff size={20} />}
          <span>
            <strong>{online ? "Con conexión" : "Sin señal"}</strong>
            <small>{queued ? `${queued} elemento${queued > 1 ? "s" : ""} esperando sincronización` : "Todo sincronizado"}</small>
          </span>
          {online && queued > 0 && (
            <button className="btn btn--sm btn--primary" onClick={() => { syncNow(update); notify("Sincronización completa"); }}><RefreshCw size={15} /> Sincronizar</button>
          )}
        </div>
        <div className="menu">
          {menu.map(({ icon: Icon, label, sub, route }) => (
            <button key={label} onClick={() => push(route)}>
              <span className="qi qi--green"><Icon size={18} /></span>
              <span><strong>{label}</strong>{sub && <small>{sub}</small>}</span>
              <ChevronRight size={18} className="muted" />
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}

const routeState = { local: { label: "Sin publicar", tone: "warn" }, "en-cola": { label: "En cola", tone: "info" }, publicada: { label: "Publicada", tone: "ok" } } as const;

export function Saved() {
  const { state, push } = useApp();
  const list = [...state.routes].sort((a, b) => b.date - a.date);
  return (
    <div className="screen has-tabs">
      <TopBar title="Recorridos guardados" sub="En este teléfono" />
      <main className="pad">
        <p className="body-text small">Publica tus recorridos para enviar los avistamientos a la base de datos de Trail Scanner. Si no hay señal, quedarán en cola.</p>
        <div className="list-card">
          {list.map((r) => {
            const t = getTrail(r.trailId);
            const st = routeState[r.state];
            return (
              <div key={r.id} className="saved-row">
                <Photo img={t.img} className="obs-row__photo obs-row__photo--lg" />
                <span>
                  <strong>{r.title ?? t.name}</strong>
                  <small>{formatDate(r.date)} · {r.km.toFixed(1)} km · {r.observationIds.length} avist.</small>
                  <span className={`chip status--${st.tone}`}>{st.label}</span>
                </span>
                {r.state === "local" && <button className="btn btn--sm btn--accent" onClick={() => push({ name: "publish", id: r.id })}>Publicar</button>}
              </div>
            );
          })}
        </div>
        {list.length === 0 && <p className="empty-text">Aún no guardas recorridos.</p>}
      </main>
    </div>
  );
}

export function Publish({ id }: { id: string }) {
  const { state, update, back, online, notify } = useApp();
  const r = state.routes.find((x) => x.id === id);
  const [title, setTitle] = useState(r?.title ?? (r ? getTrail(r.trailId).name : ""));
  const [felt, setFelt] = useState(r ? getTrail(r.trailId).difficulty : "Moderado");
  const [cover, setCover] = useState(0);
  if (!r) return <div className="screen has-tabs"><TopBar title="Publicar" /><p className="pad empty-text">Recorrido no encontrado.</p></div>;
  const t = getTrail(r.trailId);
  const obs = state.observations.filter((o) => r.observationIds.includes(o.id));
  const publish = () => {
    update((s) => ({ ...s, routes: s.routes.map((x) => (x.id === id ? { ...x, title, state: online ? "publicada" : "en-cola" } : x)) }));
    notify(online ? "Recorrido publicado" : "Sin señal: se publicará al recuperar conexión");
    back();
  };
  return (
    <div className="screen has-tabs has-cta">
      <TopBar title="Publicar recorrido" />
      <main className="pad">
        <div className="map-card"><TrailMap trail={t} progress={Math.min(1, r.km / t.km)} /></div>
        <label className="field"><span>Nombre del recorrido</span><input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <div className="form-block">
          <span className="form-label">¿Cómo sentiste la dificultad?</span>
          <div className="chips">{(["Fácil", "Moderado", "Difícil"] as const).map((d) => <button key={d} className={`chip chip--select ${felt === d ? "is-on" : ""}`} onClick={() => setFelt(d)}>{d}</button>)}</div>
        </div>
        {obs.length > 0 && (
          <div className="form-block">
            <span className="form-label">Foto de portada</span>
            <div className="cover-pick">
              {obs.map((o, i) => (
                <button key={o.id} className={cover === i ? "is-on" : ""} onClick={() => setCover(i)}>
                  <Photo img={getSpecies(o.speciesId).img} src={o.photo} className="cover-pick__img" />
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="detail-list">
          <div><span>Distancia</span><strong>{r.km.toFixed(1)} km</strong></div>
          <div><span>Tiempo</span><strong>{formatClock(r.seconds)}</strong></div>
          <div><span>Avistamientos</span><strong>{obs.length}</strong></div>
          <div><span>Especies</span><strong>{new Set(obs.map((o) => o.speciesId)).size}</strong></div>
        </div>
        {!online && <p className="hint"><WifiOff size={14} /> Sin señal: quedará en cola y se enviará automáticamente.</p>}
      </main>
      <div className="cta-bar"><button className="btn btn--primary" onClick={publish}><CloudUpload size={18} /> Publicar recorrido</button></div>
    </div>
  );
}

export function Ranking() {
  const { state } = useApp();
  const mine = state.observations.filter((o) => o.status === "validada").length + 120;
  const list = [...ranking, { name: `${state.userName} (tú)`, count: mine, me: true }].sort((a, b) => b.count - a.count);
  return (
    <div className="screen has-tabs">
      <TopBar title="Ranking" sub="Se actualiza al sincronizar" />
      <main className="pad">
        <div className="rank-hero">
          <Crown size={34} />
          <p>Por avistamientos validados, no por cantidad de fotos. La calidad de los datos es lo que más ayuda.</p>
        </div>
        <div className="list-card">
          {list.map((u, i) => (
            <div key={u.name} className={`rank-row ${"me" in u ? "is-me" : ""}`}>
              <b className={i < 3 ? `medal medal--${i + 1}` : "medal"}>{i + 1}</b>
              <span className="avatar avatar--sm">{u.name.slice(0, 1)}</span>
              <strong>{u.name}</strong>
              <small>{u.count} validados</small>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

export function Highlights() {
  const { state, push } = useApp();
  const mine = [...state.observations].sort((a, b) => b.confidence - a.confidence).slice(0, 6);
  return (
    <div className="screen has-tabs">
      <TopBar title="Fotos destacadas" />
      <main className="pad">
        <SectionHead title="Tus mejores fotos" />
        <div className="photo-grid">
          {mine.map((o) => (
            <button key={o.id} onClick={() => push({ name: "observation", id: o.id })}>
              <Photo img={getSpecies(o.speciesId).img} src={o.photo} className="photo-grid__img"><span>{getSpecies(o.speciesId).name}</span></Photo>
            </button>
          ))}
        </div>
        <SectionHead eyebrow="Descargadas con tu guía" title="De la comunidad" />
        <div className="photo-grid">
          {[...allSpecies].reverse().slice(0, 9).map((s, i) => (
            <button key={s.id} onClick={() => push({ name: "species", id: s.id })}>
              <Photo img={s.img} className="photo-grid__img"><span>{ranking[i % ranking.length].name}</span></Photo>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}

export function Collaborators() {
  const [soon, setSoon] = useState(false);
  return (
    <div className="screen has-tabs">
      <TopBar title="Colaboradores" />
      <main className="pad">
        <div className="rank-hero">
          <HandHeart size={32} />
          <p>Esto no sería posible sin ustedes. ¡Muchas gracias!</p>
        </div>
        <div className="collab-grid">
          {collaborators.map((c) => (
            <div key={c.name} className="collab">
              <span>{c.name.split(" ").filter((w) => w.length > 2).map((w) => w[0]).join("").slice(0, 3)}</span>
              <strong>{c.name}</strong>
              <small>{c.role}</small>
            </div>
          ))}
        </div>
        <button className="btn btn--primary" onClick={() => setSoon(true)}><Globe size={17} /> Sitio web</button>
        <button className="btn btn--ghost" onClick={() => setSoon(true)}><HandHeart size={17} /> Donar al proyecto</button>
      </main>
      <Sheet open={soon} onClose={() => setSoon(false)} tone="center">
        <div className="dialog">
          <Illustration tone="orange"><Bug size={28} /></Illustration>
          <h3>Próximamente</h3>
          <p>Estamos trabajando para habilitar esta sección. Necesitará conexión a internet.</p>
          <button className="btn btn--primary" onClick={() => setSoon(false)}>Aceptar</button>
        </div>
      </Sheet>
    </div>
  );
}

export function SettingsScreen({ onOpen }: { onOpen: (r: Route) => void }) {
  const { state, update, push, reset } = useApp();
  const [devOpen, setDevOpen] = useState(false);
  return (
    <div className="screen has-tabs">
      <TopBar title="Ajustes" />
      <main className="pad">
        <div className="menu">
          <div className="menu__row">
            <span className="qi qi--green"><Languages size={18} /></span>
            <span><strong>Idioma</strong></span>
            <Segmented options={["ES", "EN"] as const} value={state.language === "es" ? "ES" : "EN"} onChange={(v) => update((s) => ({ ...s, language: v === "ES" ? "es" : "en" }))} />
          </div>
          <div className="menu__row">
            <span className="qi qi--green"><Wifi size={18} /></span>
            <span><strong>Sincronizar solo con Wi-Fi</strong><small>Ahorra datos móviles</small></span>
            <label className="switch"><input type="checkbox" checked={state.wifiOnly} onChange={(e) => update((s) => ({ ...s, wifiOnly: e.target.checked }))} /><i /></label>
          </div>
          <button onClick={() => push({ name: "downloads" })}>
            <span className="qi qi--green"><Download size={18} /></span>
            <span><strong>Guías y almacenamiento</strong><small>Administrar descargas</small></span>
            <ChevronRight size={18} className="muted" />
          </button>
          <div className="menu__row">
            <span className="qi qi--green"><BadgeCheck size={18} /></span>
            <span><strong>Modelo de reconocimiento</strong><small>Patagonia v0.3 · 38 MB · {trails.length} senderos</small></span>
          </div>
          <button onClick={() => push({ name: "sources" })}>
            <span className="qi qi--green"><BookMarked size={18} /></span>
            <span><strong>Fuentes y créditos</strong><small>Bibliografía, datos y autores de las fotos</small></span>
            <ChevronRight size={18} className="muted" />
          </button>
          <button onClick={() => setDevOpen(true)}>
            <span className="qi qi--sand"><Code2 size={18} /></span>
            <span><strong>Mapa de pantallas</strong><small>Para revisión del desarrollador</small></span>
            <ChevronRight size={18} className="muted" />
          </button>
          <a href={`${import.meta.env.BASE_URL}downloads/trail-scanner-codigo.zip`} download>
            <span className="qi qi--sand"><Download size={18} /></span>
            <span><strong>Descargar código (ZIP)</strong><small>Para el desarrollador</small></span>
          </a>
          <button onClick={() => { localStorage.removeItem("elun-state-v1"); location.reload(); }}>
            <span className="qi qi--sand"><RotateCcw size={18} /></span>
            <span><strong>Restablecer datos de prueba</strong><small>Vuelve al estado inicial</small></span>
          </button>
          <button onClick={() => { update((s) => ({ ...s, onboarded: false })); reset({ name: "splash" }); }}>
            <span className="qi qi--sand"><LogOut size={18} /></span>
            <span><strong>Cerrar sesión</strong></span>
          </button>
        </div>
        <p className="muted small center">Trail Scanner · prototipo 0.1 · funciona sin conexión</p>
        <p className="muted small center">Senderos de parques nacionales: © colaboradores de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> (ODbL)</p>
      </main>
      <Sheet open={devOpen} onClose={() => setDevOpen(false)} title="Todas las pantallas">
        <div className="screen-index">
          {screenIndex.map((g) => (
            <div key={g.group}>
              <p className="eyebrow">{g.group}</p>
              {g.items.map((it) => (
                <button key={it.label} onClick={() => { setDevOpen(false); onOpen(it.route); }}>
                  {it.label}<ChevronRight size={15} />
                </button>
              ))}
            </div>
          ))}
        </div>
      </Sheet>
    </div>
  );
}

export function Sources() {
  const f = fuentesGuias();
  const [open, setOpen] = useState(false);
  const fotosLibres = f.fotosInat.reduce((n, l) => n + l.cantidad, 0);
  return (
    <div className="screen has-tabs">
      <TopBar title="Fuentes y créditos" sub="Bibliografía de la guía" />
      <main className="pad sources">
        <section className="source-card">
          <p className="eyebrow">Bibliografía</p>
          <h3>Flora Nativa Torres del Paine</h3>
          <p>Erwin Domínguez Díaz. Ocho Libros Editores, Santiago, 2012. ISBN 978-956-335-103-3.</p>
          <small>Familia, forma de vida, meses de floración, altura y ambientes de {f.conLibro} especies de flora. Textos y fotografías del libro © Erwin Domínguez y Ocho Libros Editores.</small>
        </section>
        <section className="source-card">
          <p className="eyebrow">Observaciones</p>
          <h3>iNaturalist</h3>
          <p>Especies de cada sendero según registros con grado de investigación, es decir, identificaciones confirmadas por la comunidad de iNaturalist.</p>
          <small>{f.especies} especies en la guía. <a href="https://www.inaturalist.org" target="_blank" rel="noreferrer">inaturalist.org</a></small>
        </section>
        <section className="source-card">
          <p className="eyebrow">Mapas</p>
          <h3>OpenStreetMap</h3>
          <p>Trazado de {f.senderos} senderos.</p>
          <small>© colaboradores de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>, licencia ODbL.</small>
        </section>
        <section className="source-card">
          <p className="eyebrow">Fotografías</p>
          <h3>Equipo Trail Scanner e iNaturalist</h3>
          <p>{f.fotosEquipo} fotos propias del equipo y {fotosLibres} fotos de personas de iNaturalist con licencia libre ({f.fotosInat.map((l) => `${l.cantidad} ${l.licencia}`).join(", ")}). Cada ficha muestra el autor de su foto.</p>
          <button className="btn btn--ghost btn--sm" onClick={() => setOpen(true)}>Ver todos los créditos</button>
        </section>
      </main>
      <Sheet open={open} onClose={() => setOpen(false)} title="Créditos de las fotos">
        <ul className="credit-list">
          {f.creditos.map((c) => (
            <li key={c.cientifico}><strong>{c.especie}</strong> <em>{c.cientifico}</em><small>{c.credito}</small></li>
          ))}
        </ul>
      </Sheet>
    </div>
  );
}

