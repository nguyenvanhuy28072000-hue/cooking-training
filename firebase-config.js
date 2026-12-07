
// Firebase SDK
const firebaseConfig = {
  apiKey: "AIzaSyDjfdGkslwx48AypyM3Xx09RHbCgEy2vZs",
  authDomain: "cookingtraining-7d507.firebaseapp.com",
  projectId: "cookingtraining-7d507",
  storageBucket: "cookingtraining-7d507.firebasestorage.app",
  messagingSenderId: "1002883812589",
  appId: "1:1002883812589:web:188c836d754a7bd9a4d0e4",
  measurementId: "G-CFE5CWQ3JW"
};

firebase.initializeApp(firebaseConfig);

const db = firebase.firestore();
const auth = firebase.auth();
