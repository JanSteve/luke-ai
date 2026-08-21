import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  onAuthStateChanged,
  User
} from "firebase/auth";

// Public Firebase config configuration
const firebaseConfig = {
  apiKey: "AIzaSyBM0vmh73JghpWuUoXPkEqBC8I_-mvnHmg",
  authDomain: "luke-ai-69270.firebaseapp.com",
  projectId: "luke-ai-69270",
  storageBucket: "luke-ai-69270.firebasestorage.app",
  messagingSenderId: "154074977301",
  appId: "1:154074977301:web:05f050e72aec89b00faa1c",
  measurementId: "G-BZXB39SDVC"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export {
  auth,
  googleProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
};

export type { User };
