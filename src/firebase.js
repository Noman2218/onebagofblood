import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";
import { getAnalytics, isSupported } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyD8Kf4hUdWfVIa2Iz_Ivv19pBvMjL_7dqs",
  authDomain: "onebagofblood-679c4.firebaseapp.com",
  databaseURL: "https://onebagofblood-679c4-default-rtdb.firebaseio.com",
  projectId: "onebagofblood-679c4",
  storageBucket: "onebagofblood-679c4.firebasestorage.app",
  messagingSenderId: "697548398610",
  appId: "1:697548398610:web:929b96d378ecfc08a3b8cb",
  measurementId: "G-YN1Q6ZHDP9"
};

const app = initializeApp(firebaseConfig);

isSupported().then((supported) => {
  if (supported) getAnalytics(app);
});

export const db = getDatabase(app);