import { useEffect, useState } from "react";
import { Camera, Check, CloudUpload, EyeOff, HardDrive, LocateFixed, Lock, Mail, MapPin, ShieldCheck, User, WifiOff } from "lucide-react";
import type { User as FbUser } from "firebase/auth";
import TSLogo from "../Logo";
import { aceptarConsentimiento, crearCuenta, entrarConCorreo, entrarConGoogle, mensajeError, recuperarClave, tieneConsentimiento, useUsuario } from "../cuenta";
import { useApp } from "../store";
import { Sheet } from "../ui";

export function Logo({ light = false, height }: { light?: boolean; height?: number }) {
  return <TSLogo dark={light} height={height ?? (light ? 104 : 38)} />;
}

export function Splash() {
  const { state, reset } = useApp();
  const usuario = useUsuario();
  const [listo, setListo] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setListo(true), 1500);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!listo || usuario === undefined) return;
    if (!usuario) reset({ name: state.onboarded ? "login" : "language" });
    else void siguientePaso(usuario, state.onboarded, reset);
  }, [listo, usuario, reset, state.onboarded, state.language]);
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

/** Después de iniciar sesión: consentimiento (si falta), permisos (primera vez) o inicio. */
async function siguientePaso(u: FbUser, onboarded: boolean, reset: ReturnType<typeof useApp>["reset"]) {
  if (!(await tieneConsentimiento(u))) reset({ name: "consent" });
  else reset({ name: onboarded ? "home" : "permissions" });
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

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function Login() {
  const { update, reset, state, notify } = useApp();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [recover, setRecover] = useState(false);
  const [recoverEmail, setRecoverEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const after = async (u: FbUser) => {
    const display = u.displayName || name.trim() || (u.email ?? "").split("@")[0];
    update((s) => ({ ...s, userName: display.charAt(0).toUpperCase() + display.slice(1) }));
    await siguientePaso(u, state.onboarded, reset);
  };
  const run = async (fn: () => Promise<FbUser>) => {
    setBusy(true);
    setError("");
    try {
      await after(await fn());
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setBusy(false);
    }
  };
  const submit = () => run(() => (mode === "login" ? entrarConCorreo(email, password) : crearCuenta(name, email, password)));
  const sendRecover = async () => {
    try {
      await recuperarClave(recoverEmail || email);
      setRecover(false);
      notify("Te enviamos un correo para crear una nueva contraseña");
    } catch (e) {
      setError(mensajeError(e));
      setRecover(false);
    }
  };

  return (
    <div className="screen screen--white start">
      <div className="start__logo"><Logo height={92} /></div>
      <div className="start__body">
        <p className="start__intro">
          Únete a nuestro proyecto de ciencia ciudadana. Tus avistamientos ayudan a construir mapas de biodiversidad actualizados de los parques.
        </p>
        <button className="block-btn google-btn" onClick={() => run(entrarConGoogle)} disabled={busy}><GoogleG /> Continuar con Google</button>
        <p className="start__label">{mode === "login" ? "O entra con tu correo" : "Crea tu cuenta con correo"}</p>
        <div className="start__fields">
          {mode === "signup" && (
            <label className="line-field"><User size={18} /><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre" autoComplete="name" /></label>
          )}
          <label className="line-field"><Mail size={18} /><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Correo electrónico" autoComplete="email" /></label>
          <label className="line-field"><Lock size={18} /><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Contraseña" autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
        </div>
        {error && <p className="start__error">{error}</p>}
        <div className="start__actions">
          <button className="block-btn block-btn--orange" onClick={submit} disabled={busy}>{busy ? "Un momento…" : mode === "login" ? "Entrar" : "Crear cuenta"}</button>
          <button className="block-btn block-btn--green" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); }} disabled={busy}>
            {mode === "login" ? "Crear una cuenta" : "Ya tengo cuenta"}
          </button>
        </div>
        <div className="start__links">
          <button onClick={() => { setRecoverEmail(email); setRecover(true); }}>Olvidé mi contraseña</button>
        </div>
      </div>
      <Sheet open={recover} onClose={() => setRecover(false)} title="Recuperar contraseña">
        <p className="sheet-text">Te enviaremos un enlace para crear una nueva contraseña. Necesitas conexión a internet.</p>
        <label className="line-field"><Mail size={18} /><input type="email" value={recoverEmail} onChange={(e) => setRecoverEmail(e.target.value)} placeholder="Correo electrónico" /></label>
        <button className="block-btn block-btn--orange" onClick={sendRecover}>Enviar enlace</button>
      </Sheet>
    </div>
  );
}

export function Consent() {
  const { state, reset } = useApp();
  const usuario = useUsuario();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const items = [
    { icon: MapPin, title: "Solo el punto del avistamiento", text: "Especie, ubicación, fecha y si confirmaste lo que propuso la IA. Así armamos mapas de biodiversidad de los parques." },
    { icon: EyeOff, title: "Tus fotos y notas no salen del teléfono", text: "La identificación se hace en tu celular. Nadie más ve tus fotos." },
    { icon: ShieldCheck, title: "Especies sensibles protegidas", text: "Para especies amenazadas la ubicación se guarda aproximada, a cerca de 1 km." },
    { icon: CloudUpload, title: "Solo dentro de los parques", text: "Se comparten los avistamientos hechos en los parques donde trabajamos, cuando tengas señal. Puedes desactivar compartir en cada uno." },
  ];
  const accept = async () => {
    if (!usuario) return;
    setBusy(true);
    try {
      await aceptarConsentimiento(usuario);
      reset({ name: state.onboarded ? "home" : "permissions" });
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="screen screen--white start">
      <div className="start__logo start__logo--sm"><Logo height={56} /></div>
      <div className="start__body">
        <h1 className="start__heading">Antes de empezar</h1>
        <p className="start__intro">Trail Scanner es un proyecto de ciencia ciudadana de Estepa Labs. Esto es lo que compartes al registrar un avistamiento:</p>
        <div className="perm-list">
          {items.map(({ icon: Icon, title, text }) => (
            <div className="perm" key={title}>
              <span className="perm__icon"><Icon size={20} /></span>
              <div><strong>{title}</strong><p>{text}</p></div>
            </div>
          ))}
        </div>
        <p className="start__intro start__intro--small">
          Puedes eliminar tu cuenta cuando quieras desde Ajustes: tus avistamientos quedan sin ningún dato tuyo. <a href={`${import.meta.env.BASE_URL}privacidad.html`}>Política de privacidad</a>
        </p>
        {error && <p className="start__error">{error}</p>}
        <div className="start__actions">
          <button className="block-btn block-btn--orange" onClick={accept} disabled={busy}>{busy ? "Un momento…" : "Acepto y quiero participar"}</button>
        </div>
      </div>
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
