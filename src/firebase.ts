// Conexión con el proyecto de Firebase de Trail Scanner (Estepa Labs).
// La configuración web no es secreta: va dentro de la app y lo que protege los
// datos son las reglas de Firestore (firestore.rules).
import { initializeApp } from "firebase/app";
import { browserLocalPersistence, indexedDBLocalPersistence, initializeAuth } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyC7GA-4PbnlTOjCoRsRuuilVxaBaFpQWwg",
  authDomain: "trailscanner-dabf2.firebaseapp.com",
  projectId: "trailscanner-dabf2",
  storageBucket: "trailscanner-dabf2.firebasestorage.app",
  messagingSenderId: "418518747319",
  appId: "1:418518747319:web:9e06c7a44c22f00d316532",
};

export const app = initializeApp(firebaseConfig);

// La sesión queda guardada en el teléfono, así que funciona sin señal después del primer inicio.
export const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });

// Caché local persistente: los avistamientos se guardan en el teléfono y Firestore
// los envía solo cuando vuelve la conexión, aunque la app se haya cerrado.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
