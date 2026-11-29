import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';

const firebaseConfig = {
  apiKey: 'AIzaSyA4VNt4lv12rpBdSbimakp2CfcfQ3T4G7I',
  authDomain: 'crypto-quest-01.firebaseapp.com',
  projectId: 'crypto-quest-01',
  storageBucket: 'crypto-quest-01.firebasestorage.app',
  messagingSenderId: '17430405498',
  appId: '1:17430405498:web:43c8b3d6e716d5af43b6c3',
  measurementId: 'G-TCF59XD138',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export const functions = getFunctions(firebaseApp);

if (import.meta.env.VITE_USE_EMULATORS === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
}
