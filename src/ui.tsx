import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, BookOpen, CircleUserRound, Compass, House, ScanLine, Wifi, WifiOff, X } from "lucide-react";
import { heroPhoto, icons, type Freq, type Img, type Trail } from "./data";
import { useApp, type Route } from "./store";

export function Photo({
  img, src, className = "", label, children,
}: { img?: Img; src?: string; className?: string; label?: string; children?: ReactNode }) {
  const icon = !src && img && "icon" in img ? icons[img.icon] : null;
  const url = src ?? (img && "file" in img ? img.file : icon ? null : heroPhoto);
  return (
    <div className={`photo ${icon ? "photo--icon" : ""} ${className}`} style={url ? { backgroundImage: `url(${url})` } : undefined} role="img" aria-label={label}>
      {icon && <img className="photo__icon" src={icon} alt="" />}
      {icon && <small className="photo__note">Sin foto propia aún</small>}
      {children}
    </div>
  );
}

export function ConnectionPill() {
  const { online } = useApp();
  return (
    <span className={`conn-pill ${online ? "" : "conn-pill--off"}`} title={online ? "Con conexión" : "Sin señal"}>
      {online ? <Wifi size={15} /> : <WifiOff size={15} />}
    </span>
  );
}

export function TopBar({
  title, sub, right, over = false, noBack = false,
}: { title?: string; sub?: string; right?: ReactNode; over?: boolean; noBack?: boolean }) {
  const { back, depth } = useApp();
  return (
    <header className={`topbar ${over ? "topbar--over" : ""}`}>
      {!noBack && depth > 1 ? (
        <button className="round-btn" onClick={back} aria-label="Volver"><ArrowLeft size={20} /></button>
      ) : (
        <span className="topbar__spacer" />
      )}
      <div className="topbar__title">
        {title && <strong>{title}</strong>}
        {sub && <small>{sub}</small>}
      </div>
      {right ?? <ConnectionPill />}
    </header>
  );
}

const tabOf: Partial<Record<Route["name"], string>> = {
  home: "home", explore: "explore", park: "explore", trail: "explore", guide: "explore", species: "explore", downloads: "explore",
  journal: "journal", observation: "journal",
  profile: "profile", saved: "profile", publish: "profile", ranking: "profile", highlights: "profile", collaborators: "profile", settings: "profile",
};

export const withTabs = (name: Route["name"]) => name in tabOf;

export function TabBar() {
  const { route, reset, push } = useApp();
  const current = tabOf[route.name];
  const tabs = [
    { id: "home", label: "Inicio", icon: House },
    { id: "explore", label: "Explorar", icon: Compass },
    { id: "camera", label: "Identificar", icon: ScanLine },
    { id: "journal", label: "Bitácora", icon: BookOpen },
    { id: "profile", label: "Perfil", icon: CircleUserRound },
  ] as const;
  return (
    <nav className="tabbar" aria-label="Navegación principal">
      {tabs.map(({ id, label, icon: Icon }) =>
        id === "camera" ? (
          <button key={id} className="tabbar__scan" onClick={() => push({ name: "camera" })} aria-label={label}>
            <span><Icon size={24} strokeWidth={2.2} /></span>
            <small>{label}</small>
          </button>
        ) : (
          <button
            key={id}
            className={current === id ? "is-active" : ""}
            onClick={() => current !== id && reset({ name: id })}
          >
            <Icon size={22} strokeWidth={current === id ? 2.4 : 1.8} />
            <small>{label}</small>
          </button>
        ),
      )}
    </nav>
  );
}

export function Sheet({
  open, onClose, title, children, tone,
}: { open: boolean; onClose: () => void; title?: string; children: ReactNode; tone?: "center" }) {
  if (!open) return null;
  return (
    <div className={`sheet-layer ${tone === "center" ? "sheet-layer--center" : ""}`} onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet__head">
          {title ? <h3>{title}</h3> : <span />}
          <button className="round-btn round-btn--soft" onClick={onClose} aria-label="Cerrar"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Segmented<T extends string>({
  options, value, onChange,
}: { options: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="segmented" role="tablist">
      {options.map((o) => (
        <button key={o} role="tab" aria-selected={o === value} className={o === value ? "is-on" : ""} onClick={() => onChange(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}

export function FreqTag({ freq }: { freq: Freq }) {
  return <span className={`freq freq--${freq.toLowerCase()}`}>{freq}</span>;
}

export function SectionHead({ eyebrow, title, action, onAction }: { eyebrow?: string; title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="section-head">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
      </div>
      {action && <button onClick={onAction}>{action}</button>}
    </div>
  );
}

export function Illustration({ children, tone = "green" }: { children: ReactNode; tone?: "green" | "orange" }) {
  return <div className={`illus illus--${tone}`}>{children}</div>;
}

/** Stylized offline trail map: path, waypoints and the current GPS position. */
export function TrailMap({
  trail, progress, className = "", labels = false, fit = "slice",
}: { trail: Trail; progress?: number; className?: string; labels?: boolean; fit?: "slice" | "meet" }) {
  const ref = useRef<SVGPathElement>(null);
  const [points, setPoints] = useState<{ x: number; y: number }[]>([]);
  const [current, setCurrent] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const path = ref.current;
    if (!path) return;
    const length = path.getTotalLength();
    setPoints(trail.waypoints.map((w) => path.getPointAtLength(w.at * length)));
    setCurrent(progress == null ? null : path.getPointAtLength(progress * length));
  }, [trail, progress]);

  return (
    <svg viewBox="0 0 360 200" preserveAspectRatio={`xMidYMid ${fit}`} className={`trail-map ${className}`} aria-label={`Mapa offline de ${trail.name}`}>
      <rect width="360" height="200" fill="#e4eadf" />
      {trail.geo ? (
        <g>
          {trail.geo.context.map((d, i) => <path key={i} d={d} fill="none" stroke="#b7c4b1" strokeWidth="1.6" strokeDasharray="4 3" />)}
          {trail.geo.pois.filter((p) => !trail.waypoints.some((w) => w.name.startsWith(p.name))).map((p) => (
            <g key={p.name}>
              <circle cx={p.x} cy={p.y} r="3" fill="#7d8b78" />
              {labels && <text x={p.x + 6} y={p.y - 5} className="trail-map__label trail-map__label--soft">{p.name}</text>}
            </g>
          ))}
        </g>
      ) : (
      <>
      <g fill="none" stroke="#c9d6c4" strokeWidth="1">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <ellipse key={i} cx={250 - i * 6} cy={60 + i * 4} rx={30 + i * 22} ry={18 + i * 14} />
        ))}
        {[0, 1, 2].map((i) => (
          <ellipse key={`b${i}`} cx={70} cy={60} rx={16 + i * 14} ry={10 + i * 9} />
        ))}
      </g>
      <path d="M0 200 L0 168 C 40 160, 70 190, 120 182 S 190 200, 210 200 Z" fill="#b9d3d6" />
      <path d="M270 200 C 280 180, 320 176, 360 184 L360 200 Z" fill="#b9d3d6" />
      </>
      )}
      <path ref={ref} d={trail.path} fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
      <path d={trail.path} fill="none" stroke="#e04a07" strokeWidth="3.5" strokeLinecap="round" pathLength={1} strokeDasharray="0.014 0.012" />
      {progress != null && (
        <path d={trail.path} fill="none" stroke="#5aa741" strokeWidth="4.5" strokeLinecap="round" pathLength={1} strokeDasharray={`${progress} 2`} />
      )}
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r={i === 0 || i === points.length - 1 ? 6.5 : 4} fill={i === points.length - 1 ? "#e04a07" : "#5aa741"} stroke="#fff" strokeWidth="2.5" />
          {labels && (
            <text x={p.x + 9} y={p.y + 4} className="trail-map__label">{trail.waypoints[i].name}</text>
          )}
        </g>
      ))}
      {current && (
        <g>
          <circle cx={current.x} cy={current.y} r="16" fill="#e04a07" opacity=".18" className="pulse" />
          <circle cx={current.x} cy={current.y} r="8" fill="#e04a07" stroke="#fff" strokeWidth="3" />
        </g>
      )}
    </svg>
  );
}
