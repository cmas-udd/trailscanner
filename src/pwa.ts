import { useEffect, useState } from "react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();

export function setupPwa() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    listeners.forEach((l) => l());
  });
  // Only the production build ships the precache manifest the worker needs.
  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {});
    });
  }
}

export const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function useInstall() {
  const [available, setAvailable] = useState(deferred != null);
  useEffect(() => {
    const l = () => setAvailable(deferred != null);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    deferred = null;
    setAvailable(false);
  };
  return { available, install };
}
