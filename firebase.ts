import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCMN5P0kPJa2HcQYajkJO_HkeEy1xFpcX8",
  authDomain: "smart-shoes-555ee.firebaseapp.com",
  projectId: "smart-shoes-555ee",
  storageBucket: "smart-shoes-555ee.appspot.com",
  messagingSenderId: "869334158355",
  appId: "1:869334158355:web:b7f831c6718496a86483e6",
  databaseURL: "https://smart-shoes-555ee-default-rtdb.firebaseio.com/",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getDatabase(app);
export const firestore = getFirestore(app);
