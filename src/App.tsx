import { useState } from "react";
import { Download, FileArchive, WifiOff } from "lucide-react";
import { DownloadButton, getPlatform, InstallQr, InstallSteps } from "./install";
import { screenIndex } from "./screenIndex";
import { AppProvider, useApp, type Route } from "./store";
import { isStandalone } from "./pwa";
import { TabBar, withTabs } from "./ui";
import { Language, Login, Logo, Permissions, Splash } from "./screens/Start";
import { Downloads, Explore, Home, ParkScreen } from "./screens/Explore";
import { Guide, SpeciesScreen, TrailScreen } from "./screens/Trail";
import { CameraScreen, Result, Sighting, Summary, Tracking } from "./screens/Field";
import { Collaborators, Highlights, Journal, ObservationScreen, Profile, Publish, Ranking, Saved, SettingsScreen, Sources } from "./screens/Me";

/** Jumps straight to any screen, preparing the demo state it needs (developer review). */
function useOpenScreen() {
  const { state, update, capture, setCapture, reset, push } = useApp();
  return (r: Route) => {
    if ((r.name === "tracking" || r.name === "summary") && !state.active) {
      update((s) => ({ ...s, active: { trailId: "mirador-cuernos", startedAt: Date.now() - 150_000, demo: true, observationIds: [] } }));
    }
    if ((r.name === "result" || r.name === "sighting") && !capture) {
      setCapture({ candidates: [{ id: "orq-porcelana", score: 0.91, source: "detector" }, { id: "orq-verde-limon", score: 0.05, source: "similitud" }, { id: "blanquita", score: 0.02, source: "similitud" }] });
    }
    if (["splash", "language", "login", "permissions", "home"].includes(r.name)) reset(r);
    else {
      reset({ name: "home" });
      push(r);
    }
  };
}

function CurrentScreen() {
  const { route } = useApp();
  const open = useOpenScreen();
  switch (route.name) {
    case "splash": return <Splash />;
    case "language": return <Language />;
    case "login": return <Login />;
    case "permissions": return <Permissions />;
    case "home": return <Home />;
    case "explore": return <Explore key={route.view ?? "Lista"} view={route.view} />;
    case "park": return <ParkScreen key={route.id} id={route.id} />;
    case "downloads": return <Downloads />;
    case "trail": return <TrailScreen key={route.id} id={route.id} />;
    case "guide": return <Guide key={`${route.trailId}${route.group}`} trailId={route.trailId} group={route.group} />;
    case "species": return <SpeciesScreen key={route.id} id={route.id} trailId={route.trailId} />;
    case "tracking": return <Tracking />;
    case "camera": return <CameraScreen />;
    case "result": return <Result />;
    case "sighting": return <Sighting speciesId={route.speciesId} unsure={route.unsure} answer={route.answer} aiSpeciesId={route.aiSpeciesId} />;
    case "summary": return <Summary />;
    case "journal": return <Journal />;
    case "observation": return <ObservationScreen key={route.id} id={route.id} />;
    case "profile": return <Profile />;
    case "saved": return <Saved />;
    case "publish": return <Publish id={route.id} />;
    case "ranking": return <Ranking />;
    case "highlights": return <Highlights />;
    case "collaborators": return <Collaborators />;
    case "settings": return <SettingsScreen onOpen={open} />;
    case "sources": return <Sources />;
  }
}

function ReviewPanel() {
  const { route } = useApp();
  const open = useOpenScreen();
  const [help, setHelp] = useState(false);
  const platform = getPlatform();
  return (
    <aside className="review">
      <Logo />
      <div>
        <p className="eyebrow">Guía de campo inteligente</p>
        <h1>Senderos y especies,<br /><em>incluso sin señal.</em></h1>
        <p className="review__lead">App instalable que funciona completamente offline: mapas, guías de especies y reconocimiento con IA en el teléfono.</p>
      </div>
      <div className="install-card">
        <div className="install-card__main">
          {platform === "desktop" && <InstallQr />}
          <div>
            <strong>Descarga Trail Scanner</strong>
            <p>{platform === "desktop" ? "Escanea el código con tu teléfono o instálala en este computador." : "Instálala en tu teléfono para usarla sin señal."}</p>
            <DownloadButton onHelp={() => setHelp((h) => !h)} className="btn btn--primary btn--sm" />
          </div>
        </div>
        {help && <InstallSteps platform={platform} />}
        <p className="install-card__note"><WifiOff size={14} /> Tras abrirla una vez con internet, queda guardada completa en el teléfono.</p>
      </div>
      <a className="code-card" href={`${import.meta.env.BASE_URL}downloads/trail-scanner-codigo.zip`} download>
        <span className="qi qi--green"><FileArchive size={20} /></span>
        <span><strong>Descargar código (ZIP)</strong><small>Proyecto completo + guía para convertirla en app nativa</small></span>
        <Download size={18} />
      </a>
      <div className="review__index">
        <p className="eyebrow">Todas las pantallas</p>
        {screenIndex.map((g) => (
          <div key={g.group} className="review__group">
            <span>{g.group}</span>
            <div>
              {g.items.map((it) => (
                <button key={it.label} className={JSON.stringify(it.route) === JSON.stringify(route) ? "is-on" : ""} onClick={() => open(it.route)}>{it.label}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}

function Shell() {
  const { route, toast } = useApp();
  const standalone = isStandalone();
  return (
    <div className={`stage ${standalone ? "stage--app" : ""}`}>
      {!standalone && <ReviewPanel />}
      <div className="device">
        <div className="device__status"><span>9:41</span><span className="device__icons"><WifiOff size={13} /> 82%</span></div>
        <div className="device__screen">
          <CurrentScreen />
          {withTabs(route.name) && <TabBar />}
          {toast && <div className="toast" role="status">{toast}</div>}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
