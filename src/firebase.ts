import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getFirestore,
  runTransaction,
} from 'firebase/firestore';
import { shelves } from './warehouse';

const {
  VITE_FIREBASE_API_KEY,
  VITE_FIREBASE_AUTH_DOMAIN,
  VITE_FIREBASE_PROJECT_ID,
  VITE_FIREBASE_APP_ID,
  VITE_FIREBASE_EMULATORS,
} = import.meta.env;
const emulators = import.meta.env.DEV && VITE_FIREBASE_EMULATORS === 'true';
const config = emulators
  ? { apiKey: 'demo-pickroute', projectId: 'demo-pickroute' }
  : {
      apiKey: VITE_FIREBASE_API_KEY,
      authDomain: VITE_FIREBASE_AUTH_DOMAIN,
      projectId: VITE_FIREBASE_PROJECT_ID,
      appId: VITE_FIREBASE_APP_ID,
    };
const app = config.apiKey && config.projectId ? initializeApp(config) : null;
export const auth = app ? getAuth(app) : null;
const database = app ? getFirestore(app) : null;

if (emulators && auth && database) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(database, '127.0.0.1', 8080);
}

export function routeCollection(uid: string) {
  return collection(database!, 'users', uid, 'routes');
}

export async function loadCatalog(uid: string): Promise<Record<string, string>> {
  const catalog = doc(database!, 'users', uid, 'catalog', 'demo');
  return runTransaction(database!, async (transaction) => {
    const snapshot = await transaction.get(catalog);
    if (snapshot.exists()) return snapshot.data().products;
    const products = Object.fromEntries(shelves.map(({ id, product }) => [id, product]));
    transaction.set(catalog, { products });
    return products;
  });
}

export {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
export {
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
