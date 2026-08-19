// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBdPEuR5YKd2xnMarMhresD0ndWdNgk2Kg",
  authDomain: "efootball-tournament-manager.firebaseapp.com",
  projectId: "efootball-tournament-manager",
  storageBucket: "efootball-tournament-manager.firebasestorage.app",
  messagingSenderId: "960178302903",
  appId: "1:960178302903:web:88304fa78eadfd55dec232",
  measurementId: "G-LCYJ4YWRV9"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);