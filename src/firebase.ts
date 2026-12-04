import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBpQLTFCvodbYJVMVw_EsQiEp9GRP-bKhU",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "kishanm-chat.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "kishanm-chat",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "kishanm-chat.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "552468386707",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:552468386707:web:cbbc53d478a268e8a5ce66",
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId
);

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();

export const ADMIN_EMAIL = "kishanmpatil1@gmail.com";
