// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyC52MLsSXnm36D5UK5mE5sdFesPMdDM82g",
  authDomain: "cookingtraining-ed176.firebaseapp.com",
  databaseURL: "https://cookingtraining-ed176-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "cookingtraining-ed176",
  storageBucket: "cookingtraining-ed176.firebasestorage.app",
  messagingSenderId: "1051748484372",
  appId: "1:1051748484372:web:99975bfd6df4789572ae01",
  measurementId: "G-29VXVK6EP8"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);