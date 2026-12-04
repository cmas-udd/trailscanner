import { useState } from "react";
import {
  BadgeCheck, BookMarked, BookOpen, ChevronRight, CloudUpload, Code2, Download, HardDrive, Languages, LogOut,
  MapPin, ShieldCheck, UserX, Route as RouteIcon, Settings, Trash2, Wifi, WifiOff,
} from "lucide-react";
import { getSpecies, getTrail, species as allSpecies, trails, type Group } from "../data";
import { formatClock, formatDate, useApp, type Observation, type Route } from "../store";
import { screenIndex } from "../screenIndex";
import { fuentesGuias } from "../guia";
import { cerrarSesion, eliminarCuenta, mensajeError, useUsuario } from "../cuenta";
import { VERSION_APP } from "../sync";
import { Illustration, Photo, Segmented, Sheet, TopBar, TrailMap } from "../ui";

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
          <div><span>Compartir</span><strong>{o.envio === "en-cola" ? "Compartido (solo el punto)" : o.shared === false ? "Privado" : "Solo en este teléfono"}</strong></div>
        </div>
        {o.notes && <p className="note-box">“{o.notes}”</p>}
        <button className="btn btn--ghost" onClick={() => push({ name: "species", id: s.id })}>Ver ficha de la especie</button>
        <button className="btn btn--danger-ghost" onClick={() => setConfirm(true)}><Trash2 size={16} /> Eliminar avistamiento</button>
      </main>
      <Sheet open={confirm} onClose={() => setConfirm(false)} tone="center">
        <div className="dialog">
          <Illustration tone="orange"><Trash2 size={28} /></Illustration>
          <h3>¿Eliminar avistamiento?</h3>
          <p>Se borrará de tu bitácora en este teléfono. Si ya lo compartiste, el punto se mantiene en la base científica.</p>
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

export function Profile() {
  const { state, push, online } = useApp();
  const usuario = useUsuario();
  const km = state.routes.reduce((n, r) => n + r.km, 0);
  const compartidos = state.observations.filter((o) => o.envio === "en-cola").length;
  const menu: { icon: typeof Settings; label: string; sub?: string; route: Route }[] = [
    { icon: RouteIcon, label: "Recorridos guardados", sub: `${state.routes.filter((r) => r.state === "local").length} sin publicar`, route: { name: "saved" } },
    { icon: HardDrive, label: "Mis guías offline", route: { name: "downloads" } },
    { icon: BookMarked, label: "Fuentes y créditos", route: { name: "sources" } },
    { icon: Settings, label: "Ajustes", route: { name: "settings" } },
  ];
  const nombre = state.userName || usuario?.displayName || "Observador";
  return (
    <div className="screen has-tabs">
      <TopBar title="Perfil" />
      <main className="pad">
        <section className="profile-card">
          <span className="avatar">{nombre.slice(0, 1).toUpperCase()}</span>
          <div>
            <h1>{nombre}</h1>
            <p>{usuario?.email ?? "Ciencia ciudadana en la Patagonia"}</p>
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
            <small>
              {compartidos
                ? `${compartidos} avistamiento${compartidos > 1 ? "s" : ""} compartido${compartidos > 1 ? "s" : ""}. ${online ? "Se envían solos." : "Se enviarán cuando vuelva la señal."}`
                : "Tus avistamientos en los parques se comparten solos cuando hay señal."}
            </small>
          </span>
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

export function SettingsScreen({ onOpen }: { onOpen: (r: Route) => void }) {
  const { state, update, push, reset, notify } = useApp();
  const usuario = useUsuario();
  const [devOpen, setDevOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);
  const [delBusy, setDelBusy] = useState(false);
  const [delError, setDelError] = useState("");
  const salir = async () => {
    await cerrarSesion();
    reset({ name: "login" });
  };
  const eliminar = async () => {
    setDelBusy(true);
    setDelError("");
    try {
      await eliminarCuenta();
      update((s) => ({ ...s, userName: "", observations: [], routes: [], active: null }));
      setDelOpen(false);
      notify("Tu cuenta fue eliminada");
      reset({ name: "login" });
    } catch (e) {
      setDelError(mensajeError(e));
    } finally {
      setDelBusy(false);
    }
  };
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
          {import.meta.env.DEV && (
            <button onClick={() => setDevOpen(true)}>
              <span className="qi qi--sand"><Code2 size={18} /></span>
              <span><strong>Mapa de pantallas</strong><small>Para revisión del desarrollador</small></span>
              <ChevronRight size={18} className="muted" />
            </button>
          )}
          <a href={`${import.meta.env.BASE_URL}privacidad.html`}>
            <span className="qi qi--green"><ShieldCheck size={18} /></span>
            <span><strong>Política de privacidad</strong><small>Qué datos se comparten y para qué</small></span>
            <ChevronRight size={18} className="muted" />
          </a>
          <button onClick={salir}>
            <span className="qi qi--sand"><LogOut size={18} /></span>
            <span><strong>Cerrar sesión</strong><small>{usuario?.email ?? ""}</small></span>
          </button>
          <button onClick={() => { setDelError(""); setDelOpen(true); }}>
            <span className="qi qi--sand"><UserX size={18} /></span>
            <span><strong>Eliminar mi cuenta</strong><small>Tus avistamientos quedan anónimos</small></span>
          </button>
        </div>
        <p className="muted small center">Trail Scanner {VERSION_APP} · Estepa Labs · funciona sin conexión</p>
        <p className="muted small center">Senderos de parques nacionales: © colaboradores de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> (ODbL)</p>
      </main>
      <Sheet open={delOpen} onClose={() => setDelOpen(false)} tone="center">
        <div className="dialog">
          <Illustration tone="orange"><UserX size={28} /></Illustration>
          <h3>¿Eliminar tu cuenta?</h3>
          <p>Se borra tu cuenta y tu perfil. Los puntos que compartiste quedan en la base científica sin ningún dato tuyo. Tu bitácora de este teléfono también se borra. No se puede deshacer.</p>
          {delError && <p className="start__error">{delError}</p>}
          <button className="btn btn--danger" onClick={eliminar} disabled={delBusy}>{delBusy ? "Eliminando…" : "Eliminar cuenta"}</button>
          <button className="btn btn--ghost" onClick={() => setDelOpen(false)}>Cancelar</button>
        </div>
      </Sheet>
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

