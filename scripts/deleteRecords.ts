// //to run code : npx ts-node scripts/deleteRecords.ts
// import { initializeApp } from "firebase/app";
// import { getDatabase, ref, get, remove } from "firebase/database";

// // 🔹 نفس firebaseConfig اللي في seed script
// const firebaseConfig = {
//   apiKey: "YOUR_API_KEY",
//   authDomain: "YOUR_AUTH_DOMAIN",
//   databaseURL: "https://smart-shoes-555ee-default-rtdb.firebaseio.com",
//   projectId: "YOUR_PROJECT_ID",
//   storageBucket: "YOUR_STORAGE_BUCKET",
//   messagingSenderId: "YOUR_MSG_ID",
//   appId: "YOUR_APP_ID"
// };

// const app = initializeApp(firebaseConfig);
// const db = getDatabase(app);

// async function deleteLimitedRecords(limit: number) {
//   const dataRef = ref(db, "sensor-data");

//   const snapshot = await get(dataRef);

//   if (!snapshot.exists()) {
//     console.log("No data found");
//     return;
//   }

//   const data = snapshot.val();
//   const keys = Object.keys(data);

//   const keysToDelete = keys.slice(0, limit);

//   for (const key of keysToDelete) {
//     await remove(ref(db, `sensor-data/${key}`));    //await remove(ref(db, "sensor-data"));     =>delete all nodes
//     console.log(`Deleted: ${key}`);
//   }

//   console.log(`✅ Deleted ${keysToDelete.length} records successfully`);
// }

// deleteLimitedRecords(2000); // 👈 غيري الرقم هنا


//=====================================================================


// to run: npx ts-node scripts/deleteRecords.ts

import { initializeApp } from "firebase/app";
import { getDatabase, ref, get, remove } from "firebase/database";

// 🔹 Firebase config
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_AUTH_DOMAIN",
  databaseURL: "https://smart-shoes-555ee-default-rtdb.firebaseio.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MSG_ID",
  appId: "YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// 🔥 function الحذف
async function deleteLimitedRecords(limit: number) {
  // 🟡 غيري دول حسب اللي عايزاه
  const patientId = "PAT003";
  const date = "2026-04-20";
  const leg = "RIGHT"; // LEFT أو RIGHT

  const path = `sensor-data/${patientId}/${date}/${leg}`;
  const dataRef = ref(db, path);

  console.log("📍 PATH:", path);

  const snapshot = await get(dataRef);

  if (!snapshot.exists()) {
    console.log("❌ No data found at this path");
    return;
  }

  const data = snapshot.val();
  const keys = Object.keys(data);

  console.log("📊 Total records:", keys.length);

  if (keys.length === 0) {
    console.log("⚠️ No records to delete");
    return;
  }

  // 🟡 تحديد عدد اللي هيتحذف
  const keysToDelete = keys.slice(0, limit);

  console.log("🗑️ Keys to delete:", keysToDelete);

  let count = 0;

  for (const key of keysToDelete) {
    await remove(ref(db, `${path}/${key}`));
    console.log(`✅ Deleted: ${key}`);
    count++;
  }

  console.log(`🔥 Done! Deleted ${count} records from ${leg}`);
}

// 🟡 غيري الرقم هنا
deleteLimitedRecords(200);
