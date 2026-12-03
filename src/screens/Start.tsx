import { useEffect, useState } from "react";
import { Camera, Check, HardDrive, LocateFixed, Lock, Mail, User, WifiOff } from "lucide-react";
import TSLogo from "../Logo";
import { useApp } from "../store";
import { Sheet } from "../ui";

export function Logo({ light = false, height }: { light?: boolean; height?: number }) {
  return <TSLogo dark={light} height={height ?? (light ? 104 : 38)} />;
}

export function Splash() {
  const { state, reset } = useApp();
  useEffect(() => {
    const t = window.setTimeout(() => reset({ name: state.onboarded ? "home" : "language" }), 2000);
    return () => window.clearTimeout(t);
  }, [reset, state.onboarded]);
  return (
    <div className="splash">
      <div className="splash__logo"><Logo light height={112} /></div>
      <div className="splash__foot">
        <span className="splash__bar"><i /></span>
        <p>Sistema colaborativo de monitoreo de la biodiversidad</p>
      </div>
    </div>
  );
}

function FlagES() {
  return (
    <svg viewBox="0 0 60 40" className="flag" aria-hidden="true">
      <rect width="60" height="40" fill="#c60b1e" />
      <rect y="10" width="60" height="20" fill="#ffc400" />
    </svg>
  );
}

function FlagUK() {
  return (
    <svg viewBox="0 0 60 40" className="flag" aria-hidden="true">
      <clipPath id="uk"><rect width="60" height="40" /></clipPath>
      <g clipPath="url(#uk)">
        <rect width="60" height="40" fill="#012169" />
        <path d="M0 0 60 40M60 0 0 40" stroke="#fff" strokeWidth="8" />
        <path d="M0 0 60 40M60 0 0 40" stroke="#c8102e" strokeWidth="3" />
        <path d="M30 0v40M0 20h60" stroke="#fff" strokeWidth="12" />
        <path d="M30 0v40M0 20h60" stroke="#c8102e" strokeWidth="7" />
      </g>
    </svg>
  );
}

export function Language() {
  const { state, update, push } = useApp();
  const choose = (language: "es" | "en") => {
    update((s) => ({ ...s, language }));
    push({ name: "login" });
  };
  return (
    <div className="screen screen--white start">
      <div className="start__logo"><Logo height={92} /></div>
      <div className="start__body start__body--center">
        <h1 className="start__title">Bienvenido <span>|</span> Welcome</h1>
        <p className="start__sub">Elige idioma <span>|</span> Choose language</p>
        <div className="flags">
          <button className={state.language === "es" ? "is-on" : ""} onClick={() => choose("es")}>
            <FlagES /><strong>Español</strong>
          </button>
          <button className={state.language === "en" ? "is-on" : ""} onClick={() => choose("en")}>
            <FlagUK /><strong>English</strong>
          </button>
        </div>
      </div>
      <p className="start__foot"><WifiOff size={14} /> Funciona sin señal en los parques</p>
    </div>
  );
}

export function Login() {
  const { update, push, state } = useApp();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [recover, setRecover] = useState(false);
  const enter = () => {
    const fromMail = email.split("@")[0];
    const display = name.trim() || (fromMail ? fromMail.charAt(0).toUpperCase() + fromMail.slice(1) : state.userName);
    update((s) => ({ ...s, userName: display }));
    push({ name: "permissions" });
  };
  return (
    <div className="screen screen--white start">
      <div className="start__logo"><Logo height={92} /></div>
      <div className="start__body">
        <p className="start__intro">
          Únete a nuestro proyecto de ciencia ciudadana. Tus fotografías ayudarán a recopilar datos de biodiversidad actualizados.
          ¡Contribuye con tu conocimiento y descubre la riqueza natural de estos lugares junto a nosotros!
        </p>
        <p className="start__label">{mode === "login" ? "Iniciando sesión" : "Creando cuenta"}</p>
        <div className="start__fields">
          {mode === "signup" && (
            <label className="line-field"><User size={18} /><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre" autoComplete="name" /></label>
          )}
          <label className="line-field"><Mail size={18} /><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Correo electrónico" autoComplete="email" /></label>
          <label className="line-field"><Lock size={18} /><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Contraseña" autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
        </div>
        <div className="start__actions">
          <button className="block-btn block-btn--orange" onClick={enter}>{mode === "login" ? "Entrar" : "Crear cuenta"}</button>
          <button className="block-btn block-btn--green" onClick={() => setMode(mode === "login" ? "signup" : "login")}>
            {mode === "login" ? "Registrar" : "Ya tengo cuenta"}
          </button>
          <button className="block-btn block-btn--dark" onClick={() => push({ name: "collaborators" })}>Colaboradores</button>
        </div>
        <div className="start__links">
          <button onClick={enter}>Entrar sin cuenta</button>
          <button onClick={() => setRecover(true)}>Recuperar clave</button>
        </div>
      </div>
      <Sheet open={recover} onClose={() => setRecover(false)} title="Recuperar clave">
        <p className="sheet-text">Te enviaremos un enlace para crear una nueva clave. Necesitas conexión a internet.</p>
        <label className="line-field"><Mail size={18} /><input type="email" defaultValue={email} placeholder="Correo electrónico" /></label>
        <button className="block-btn block-btn--orange" onClick={() => setRecover(false)}>Enviar enlace</button>
      </Sheet>
    </div>
  );
}

export function Permissions() {
  const { update, reset } = useApp();
  const items = [
    { icon: LocateFixed, title: "Ubicación", text: "El GPS funciona sin señal y guarda tu recorrido en el sendero." },
    { icon: Camera, title: "Cámara", text: "Fotografía especies y reconócelas con la IA del teléfono." },
    { icon: HardDrive, title: "Almacenamiento", text: "Guarda mapas, guías y modelos para usarlos sin conexión." },
  ];
  const finish = () => {
    navigator.geolocation?.getCurrentPosition(() => {}, () => {}, { timeout: 4000 });
    update((s) => ({ ...s, onboarded: true }));
    reset({ name: "home" });
  };
  return (
    <div className="screen screen--white start">
      <div className="start__logo start__logo--sm"><Logo height={56} /></div>
      <div className="start__body">
        <h1 className="start__heading">Prepara tu teléfono para terreno</h1>
        <p className="start__intro">Trail Scanner funciona completamente offline. Para eso necesita estos permisos.</p>
        <div className="perm-list">
          {items.map(({ icon: Icon, title, text }) => (
            <div className="perm" key={title}>
              <span className="perm__icon"><Icon size={20} /></span>
              <div><strong>{title}</strong><p>{text}</p></div>
              <Check size={18} className="perm__check" />
            </div>
          ))}
        </div>
        <div className="start__actions">
          <button className="block-btn block-btn--orange" onClick={finish}>Permitir y comenzar</button>
          <button className="start__skip" onClick={finish}>Ahora no</button>
        </div>
      </div>
    </div>
  );
}
