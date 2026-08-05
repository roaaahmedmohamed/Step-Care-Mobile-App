import { doc, getDoc, writeBatch } from "firebase/firestore";
import { firestore } from "@/firebase";

type SeedUser = {
  name: string;
  email: string;
};

const firstNames = ["Ahmed", "Sara", "Mona", "Youssef", "Omar", "Nour", "Laila", "Hassan"];
const lastNames = ["Adel", "Mahmoud", "Ibrahim", "Khaled", "Samir", "Hegazy", "Mostafa", "Ali"];
const bloodTypes = ["A+", "A-", "B+", "B-", "AB+", "O+", "O-"];
const allergies = ["None", "Penicillin", "Seafood", "Dust", "Aspirin"];
const chronicDiseases = ["None", "Hypertension", "Diabetes", "Asthma"];
const doctors = [
  { name: "Dr. Ahmed Hassan", specialty: "Orthopedic" },
  { name: "Dr. Sara Ali", specialty: "Physiotherapy" },
  { name: "Dr. Reem Mostafa", specialty: "Neurology" },
  { name: "Dr. Karim Nader", specialty: "Rehabilitation" },
];

function hashString(input: string) {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function pick<T>(arr: T[], seed: number, offset = 0): T {
  return arr[(seed + offset) % arr.length];
}

function toIsoDate(daysAhead: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

function toPastIsoDate(daysAgo: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return date.toISOString().slice(0, 10);
}

function buildSeedProfile(uid: string, user: SeedUser) {
  const seed = hashString(uid);
  const fallbackName = `${pick(firstNames, seed)} ${pick(lastNames, seed, 3)}`;
  const displayName = user.name?.trim() || fallbackName;

  return {
    seed,
    name: displayName,
    email: user.email || `${displayName.toLowerCase().replace(/\s+/g, ".")}@example.com`,
    mrn: `PT-${uid.slice(0, 6).toUpperCase()}`,
    bloodType: pick(bloodTypes, seed),
    allergy: pick(allergies, seed, 2),
    chronicDisease: pick(chronicDiseases, seed, 4),
    emergencyContact: `+20 10${(10000000 + (seed % 89999999)).toString().padStart(8, "0")}`,
  };
}

export async function seedPatientDataIfMissing(uid: string, user: SeedUser) {
  const patientRef = doc(firestore, "patients", uid);
  const patientSnap = await getDoc(patientRef);

  if (patientSnap.exists()) {
    return;
  }

  const seedProfile = buildSeedProfile(uid, user);
  const seed = seedProfile.seed;
  const d1 = pick(doctors, seed);
  const d2 = pick(doctors, seed, 1);
  const d3 = pick(doctors, seed, 2);

  const batch = writeBatch(firestore);

  batch.set(patientRef, {
    name: seedProfile.name,
    email: seedProfile.email,
    mrn: seedProfile.mrn,
    bloodType: seedProfile.bloodType,
    allergy: seedProfile.allergy,
    chronicDisease: seedProfile.chronicDisease,
    emergencyContact: seedProfile.emergencyContact,
    permissions: {
      doctorAccess: true,
      familyAccess: false,
    },
    createdAt: new Date(),
  });

  batch.set(doc(firestore, `patients/${uid}/appointments`, "a1"), {
    doctor: d1.name,
    specialty: d1.specialty,
    date: toIsoDate(2 + (seed % 3)),
    time: seed % 2 === 0 ? "10:00 AM" : "12:30 PM",
    status: "confirmed",
    sortOrder: 1,
  });

  batch.set(doc(firestore, `patients/${uid}/appointments`, "a2"), {
    doctor: d2.name,
    specialty: d2.specialty,
    date: toIsoDate(5 + (seed % 4)),
    time: seed % 3 === 0 ? "01:30 PM" : "11:00 AM",
    status: "pending",
    sortOrder: 2,
  });

  batch.set(doc(firestore, `patients/${uid}/medications`, "m1"), {
    name: seed % 2 === 0 ? "Vitamin D" : "Magnesium",
    dose: seed % 2 === 0 ? "2000 IU" : "400 mg",
    schedule: "Daily - 9:00 AM",
    taken: true,
    sortOrder: 1,
  });

  batch.set(doc(firestore, `patients/${uid}/medications`, "m2"), {
    name: seed % 3 === 0 ? "Ibuprofen" : "Pain Relief",
    dose: seed % 3 === 0 ? "400 mg" : "50 mg",
    schedule: "After lunch",
    taken: false,
    sortOrder: 2,
  });

  batch.set(doc(firestore, `patients/${uid}/medications`, "m3"), {
    name: "Calcium",
    dose: "500 mg",
    schedule: "Daily - 8:00 PM",
    taken: seed % 5 === 0,
    sortOrder: 3,
  });

  batch.set(doc(firestore, `patients/${uid}/labs`, "l1"), {
    test: "Blood Sugar",
    date: toPastIsoDate(2 + (seed % 5)),
    value: `${95 + (seed % 20)} mg/dL`,
    trend: "stable",
    sortOrder: 1,
  });

  batch.set(doc(firestore, `patients/${uid}/labs`, "l2"), {
    test: "CRP",
    date: toPastIsoDate(6 + (seed % 7)),
    value: `${4 + (seed % 5)} mg/L`,
    trend: seed % 2 === 0 ? "down" : "up",
    sortOrder: 2,
  });

  batch.set(doc(firestore, `patients/${uid}/visits`, "v1"), {
    date: toPastIsoDate(4 + (seed % 6)),
    complaint: seed % 2 === 0 ? "Unsteady gait in evening" : "Intermittent ankle pain",
    diagnosis: seed % 2 === 0 ? "Moderate gait instability" : "Mild ankle strain",
    plan: "Continue supervised exercises for 2 weeks",
    sortOrder: 1,
  });

  batch.set(doc(firestore, `patients/${uid}/visits`, "v2"), {
    date: toPastIsoDate(12 + (seed % 8)),
    complaint: "Follow-up review",
    diagnosis: "Functional improvement noted",
    plan: "Maintain home plan and weekly check",
    sortOrder: 2,
  });

  batch.set(doc(firestore, `patients/${uid}/invoices`, "i1"), {
    title: "Consultation",
    amount: 350 + (seed % 200),
    paid: true,
    sortOrder: 1,
  });

  batch.set(doc(firestore, `patients/${uid}/invoices`, "i2"), {
    title: "Gait Analysis Session",
    amount: 500 + (seed % 300),
    paid: seed % 2 === 0 ? false : true,
    sortOrder: 2,
  });

  batch.set(doc(firestore, `patients/${uid}/messages`, "msg1"), {
    from: "Clinic",
    text: "Please upload your latest lab result before next visit.",
    sortOrder: 1,
  });

  batch.set(doc(firestore, `patients/${uid}/messages`, "msg2"), {
    from: d3.name,
    text: "Keep your home exercise plan daily and track your symptoms.",
    sortOrder: 2,
  });

  await batch.commit();
}
