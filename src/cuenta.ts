// Cuentas de usuario: inicio de sesión con Google o correo, consentimiento y
// eliminación de la cuenta. Al eliminar la cuenta los avistamientos NO se borran:
// se anonimizan (se les quita el identificador de la persona).
import { Capacitor } from "@capacitor/core";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where, writeBatch } from "firebase/firestore";
import { useEffect, useState } from "react";
import { auth, db } from "./firebase";

/** Versión del texto de consentimiento. Si cambia, se vuelve a pedir. */
export const VERSION_CONSENTIMIENTO = 1;

export function useUsuario() {
  const [usuario, setUsuario] = useState<User | null | undefined>(auth.currentUser ?? undefined);
  useEffect(() => onAuthStateChanged(auth, (u) => setUsuario(u)), []);
  return usuario; // undefined mientras se sabe si hay sesión
}

export async function entrarConGoogle() {
  if (Capacitor.isNativePlatform()) {
    // En Android/iOS el inicio con Google es nativo; luego se pasa la credencial al SDK web.
    const r = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
    const idToken = r.credential?.idToken;
    if (!idToken) throw new Error("google-sin-token");
    return (await signInWithCredential(auth, GoogleAuthProvider.credential(idToken))).user;
  }
  return (await signInWithPopup(auth, new GoogleAuthProvider())).user;
}

export async function entrarConCorreo(correo: string, clave: string) {
  return (await signInWithEmailAndPassword(auth, correo.trim(), clave)).user;
}

export async function crearCuenta(nombre: string, correo: string, clave: string) {
  const u = (await createUserWithEmailAndPassword(auth, correo.trim(), clave)).user;
  if (nombre.trim()) await updateProfile(u, { displayName: nombre.trim() });
  return u;
}

export const recuperarClave = (correo: string) => sendPasswordResetEmail(auth, correo.trim());

export async function cerrarSesion() {
  if (Capacitor.isNativePlatform()) await FirebaseAuthentication.signOut().catch(() => undefined);
  await signOut(auth);
}

/** true si la persona ya aceptó la versión vigente del consentimiento. */
export async function tieneConsentimiento(u: User) {
  try {
    const d = await getDoc(doc(db, "usuarios", u.uid));
    return (d.data()?.consentimiento ?? 0) >= VERSION_CONSENTIMIENTO;
  } catch {
    // Sin señal y sin caché: se deja seguir; se volverá a preguntar si hace falta.
    return localStorage.getItem(`ts-consent-${u.uid}`) === String(VERSION_CONSENTIMIENTO);
  }
}

export async function aceptarConsentimiento(u: User) {
  localStorage.setItem(`ts-consent-${u.uid}`, String(VERSION_CONSENTIMIENTO));
  await setDoc(doc(db, "usuarios", u.uid), {
    consentimiento: VERSION_CONSENTIMIENTO,
    consentimientoFecha: serverTimestamp(),
  });
}

/**
 * Elimina la cuenta: anonimiza los avistamientos de la persona (quedan para la
 * ciencia sin ningún dato que la identifique), borra su perfil y su usuario.
 * Lanza "auth/requires-recent-login" si Firebase pide volver a iniciar sesión.
 */
export async function eliminarCuenta() {
  const u = auth.currentUser;
  if (!u) return;
  const propios = await getDocs(query(collection(db, "avistamientos"), where("uid", "==", u.uid)));
  for (let i = 0; i < propios.docs.length; i += 400) {
    const lote = writeBatch(db);
    for (const d of propios.docs.slice(i, i + 400)) lote.update(d.ref, { uid: "anonimo", anonimizado: true });
    await lote.commit();
  }
  await deleteDoc(doc(db, "usuarios", u.uid)).catch(() => undefined);
  localStorage.removeItem(`ts-consent-${u.uid}`);
  await deleteUser(u);
  if (Capacitor.isNativePlatform()) await FirebaseAuthentication.signOut().catch(() => undefined);
}

/** Mensaje en español para los errores más comunes de Firebase Auth. */
export function mensajeError(e: unknown) {
  const code = (e as { code?: string; message?: string })?.code ?? (e as Error)?.message ?? "";
  const m: Record<string, string> = {
    "auth/invalid-email": "El correo no es válido.",
    "auth/missing-password": "Escribe tu contraseña.",
    "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
    "auth/email-already-in-use": "Ya existe una cuenta con ese correo. Prueba entrar.",
    "auth/invalid-credential": "Correo o contraseña incorrectos.",
    "auth/wrong-password": "Correo o contraseña incorrectos.",
    "auth/user-not-found": "No hay una cuenta con ese correo.",
    "auth/too-many-requests": "Demasiados intentos. Espera un momento y vuelve a probar.",
    "auth/network-request-failed": "Necesitas conexión a internet para entrar la primera vez.",
    "auth/popup-closed-by-user": "Se cerró la ventana de Google antes de terminar.",
    "auth/requires-recent-login": "Por seguridad, vuelve a iniciar sesión y repite la acción.",
    "google-sin-token": "No se pudo completar el inicio con Google.",
  };
  return m[code] ?? (/cancel/i.test(code) ? "Inicio con Google cancelado." : "No se pudo completar. Revisa tu conexión e inténtalo de nuevo.");
}
