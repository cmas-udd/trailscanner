import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Download, Share, SquarePlus, MoreVertical, MonitorDown, X } from "lucide-react";
import { isStandalone, useInstall } from "./pwa";
import { Sheet } from "./ui";

export type Platform = "ios" | "android" | "desktop";
export function getPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "desktop";
}

/** QR of the current public URL so the app can be opened and installed on a phone. */
export function InstallQr({ size = 132 }: { size?: number }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    const url = location.origin + import.meta.env.BASE_URL;
    QRCode.toDataURL(url, { margin: 1, width: size * 2, color: { dark: "#16241e", light: "#ffffff" } })
      .then(setSrc)
      .catch(() => setSrc(null));
  }, [size]);
  if (!src) return null;
  return <img className="install-qr" src={src} width={size} height={size} alt="Código QR para abrir Trail Scanner en el teléfono" />;
}

export function InstallSteps({ platform }: { platform: Platform }) {
  if (platform === "ios") {
    return (
      <ol className="install-steps">
        <li><span>1</span>Abre este enlace en <b>Safari</b>.</li>
        <li><span>2</span>Toca <b>Compartir</b> <Share size={15} /> en la barra inferior.</li>
        <li><span>3</span>Elige <b>Agregar a inicio</b> <SquarePlus size={15} /> y confirma.</li>
      </ol>
    );
  }
  if (platform === "android") {
    return (
      <ol className="install-steps">
        <li><span>1</span>Abre este enlace en <b>Chrome</b>.</li>
        <li><span>2</span>Toca el menú <MoreVertical size={15} /> arriba a la derecha.</li>
        <li><span>3</span>Elige <b>Instalar app</b> y confirma.</li>
      </ol>
    );
  }
  return (
    <ol className="install-steps">
      <li><span>1</span>Escanea el código QR con la cámara del teléfono.</li>
      <li><span>2</span>Ábrelo en Chrome (Android) o Safari (iPhone).</li>
      <li><span>3</span>Usa <b>Instalar app</b> o <b>Agregar a inicio</b>.</li>
    </ol>
  );
}

/** Download button: native install prompt when the browser offers it, otherwise step-by-step help. */
export function DownloadButton({ onHelp, className = "btn btn--primary", label = "Descargar app" }: { onHelp: () => void; className?: string; label?: string }) {
  const { available, install } = useInstall();
  const [installed, setInstalled] = useState(isStandalone());
  useEffect(() => {
    const done = () => setInstalled(true);
    window.addEventListener("appinstalled", done);
    return () => window.removeEventListener("appinstalled", done);
  }, []);
  if (installed) {
    return <button className={className} disabled><Check size={18} /> App instalada</button>;
  }
  return (
    <button className={className} onClick={() => (available ? install() : onHelp())}>
      {getPlatform() === "desktop" && available ? <MonitorDown size={18} /> : <Download size={18} />} {label}
    </button>
  );
}

/** In-app banner shown when the app runs in a mobile browser instead of installed. */
export function InstallBanner() {
  const [hidden, setHidden] = useState(() => isStandalone() || sessionStorage.getItem("ts-install-hidden") === "1");
  const [help, setHelp] = useState(false);
  const platform = getPlatform();
  if (hidden || (platform === "desktop" && window.innerWidth >= 900)) return null;
  const close = () => {
    sessionStorage.setItem("ts-install-hidden", "1");
    setHidden(true);
  };
  return (
    <>
      <div className="install-banner">
        <span className="install-banner__icon"><Download size={19} /></span>
        <span><strong>Descarga la app</strong><small>Úsala sin señal en el parque</small></span>
        <DownloadButton onHelp={() => setHelp(true)} className="btn btn--sm btn--accent" label="Descargar" />
        <button className="install-banner__x" onClick={close} aria-label="Ocultar"><X size={16} /></button>
      </div>
      <Sheet open={help} onClose={() => setHelp(false)} title="Instalar Trail Scanner">
        <InstallSteps platform={platform} />
        <p className="hint">Después de instalarla, ábrela una vez con internet para guardar todo en el teléfono.</p>
        <button className="btn btn--primary" onClick={() => setHelp(false)}>Entendido</button>
      </Sheet>
    </>
  );
}
