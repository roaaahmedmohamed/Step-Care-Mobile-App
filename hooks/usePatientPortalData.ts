import { useCallback, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { auth, firestore } from "@/firebase";
import { seedPatientDataIfMissing } from "@/services/seedPatientData";

export type Appointment = {
  id: string;
  doctor: string;
  specialty: string;
  date: string;
  time: string;
  status: "confirmed" | "pending";
  sortOrder?: number;
};

export type Medication = {
  id: string;
  name: string;
  dose: string;
  schedule: string;
  taken: boolean;
  sortOrder?: number;
};

export type LabResult = {
  id: string;
  test: string;
  date: string;
  value: string;
  trend: "up" | "down" | "stable";
  sortOrder?: number;
};

export type Visit = {
  id: string;
  date: string;
  complaint: string;
  diagnosis: string;
  plan: string;
  sortOrder?: number;
};

export type Invoice = {
  id: string;
  title: string;
  amount: number;
  paid: boolean;
  sortOrder?: number;
};

export type Message = {
  id: string;
  from: string;
  text: string;
  sortOrder?: number;
};

export type DoctorAlert = {
  id: string;
  title: string;
  body: string;
  level: "urgent" | "info";
  createdAt?: any;
  readAt?: any;
};

export type PatientProfile = {
  name: string;
  email: string;
  mrn: string;
  doctorId: string;
  age: string;
  gender: string;
  phone: string;
  address: string;
  bloodType: string;
  allergy: string;
  chronicDisease: string;
  emergencyContact: string;
  permissions: {
    doctorAccess: boolean;
    familyAccess: boolean;
  };
  medicalHistory: {
    allergies: string[];
    chronicDiseases: string[];
    currentMedications: string[];
    surgeries: string[];
    familyHistory: string[];
    smokingStatus: string;
    notes: string;
    completed: boolean;
  };
};

export type PatientProfileInput = {
  name: string;
  age: string;
  gender: string;
  phone: string;
  address: string;
  bloodType: string;
  emergencyContact: string;
  allergies: string[];
  chronicDiseases: string[];
  currentMedications: string[];
  surgeries: string[];
  familyHistory: string[];
  smokingStatus: string;
  notes: string;
};

type PortalData = {
  uid: string;
  patientId: string;
  profile: PatientProfile;
  appointments: Appointment[];
  medications: Medication[];
  labs: LabResult[];
  visits: Visit[];
  invoices: Invoice[];
  messages: Message[];
  alerts: DoctorAlert[];
};

const sortByOrder = <T extends { sortOrder?: number }>(items: T[]) =>
  [...items].sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999));

const toText = (value: unknown) => {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  return "";
};

const toArray = (value: unknown) => {
  if (Array.isArray(value)) {
    return value
      .map((item) => toText(item))
      .filter(Boolean);
  }

  const single = toText(value);
  if (!single) return [];

  return single
    .split(/[\n,،]+/)
    .map((item) => item.trim())
    .filter(Boolean);
};

const normalizeList = (items: string[]) => {
  const seen = new Set<string>();
  const result: string[] = [];

  items.forEach((item) => {
    const cleaned = item.trim();
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(cleaned);
  });

  return result;
};

const toSummary = (items: string[], fallback = "None") => {
  const normalized = normalizeList(items);
  return normalized.length ? normalized.join(", ") : fallback;
};

const buildProfileInput = (profile: PatientProfile): PatientProfileInput => ({
  name: profile.name,
  age: profile.age,
  gender: profile.gender,
  phone: profile.phone,
  address: profile.address,
  bloodType: profile.bloodType,
  emergencyContact: profile.emergencyContact,
  allergies: profile.medicalHistory.allergies.length ? profile.medicalHistory.allergies : toArray(profile.allergy),
  chronicDiseases: profile.medicalHistory.chronicDiseases.length
    ? profile.medicalHistory.chronicDiseases
    : toArray(profile.chronicDisease),
  currentMedications: profile.medicalHistory.currentMedications,
  surgeries: profile.medicalHistory.surgeries,
  familyHistory: profile.medicalHistory.familyHistory,
  smokingStatus: profile.medicalHistory.smokingStatus,
  notes: profile.medicalHistory.notes,
});

const isMedicalHistoryComplete = (input: PatientProfileInput) =>
  [
    input.age,
    input.gender,
    input.bloodType,
    input.emergencyContact,
  ].every((value) => value.trim().length > 0) &&
  input.allergies.length > 0 &&
  input.chronicDiseases.length > 0 &&
  input.currentMedications.length > 0;

export function usePatientPortalData() {
  const [data, setData] = useState<PortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (uid: string) => {
    const userDocRef = doc(firestore, "users", uid);
    const userDocSnap = await getDoc(userDocRef);
    const userData = userDocSnap.data() as
      | { name?: string; email?: string; patientId?: string }
      | undefined;
    const patientId = userData?.patientId?.trim() || uid;
    const isLegacyPatient = !userData?.patientId;

    if (isLegacyPatient) {
      await seedPatientDataIfMissing(uid, {
        name: userData?.name ?? auth.currentUser?.displayName ?? "Demo Patient",
        email: userData?.email ?? auth.currentUser?.email ?? "demo.patient@example.com",
      });
    }

    const profileSnap = await getDoc(doc(firestore, "patients", patientId));
    const profileRaw = profileSnap.data() as
      | {
          name?: string;
          email?: string;
          mrn?: string;
          doctorId?: string;
          age?: string | number;
          gender?: string;
          phone?: string;
          address?: string;
          bloodType?: string;
          allergy?: string;
          chronicDisease?: string;
          emergencyContact?: string;
          permissions?: { doctorAccess?: boolean; familyAccess?: boolean };
          medicalHistory?: {
            allergies?: string | string[];
            chronicDiseases?: string | string[];
            currentMedications?: string | string[];
            surgeries?: string | string[];
            familyHistory?: string | string[];
            smokingStatus?: string;
            notes?: string;
            completed?: boolean;
          };
        }
      | undefined;

    if (!profileRaw) {
      throw new Error("Patient profile not found.");
    }

    const [appointmentsSnap, medsSnap, labsSnap, visitsSnap, invoicesSnap, messagesSnap, alertsSnap] =
      await Promise.all([
        getDocs(collection(firestore, `patients/${patientId}/appointments`)),
        getDocs(collection(firestore, `patients/${patientId}/medications`)),
        getDocs(collection(firestore, `patients/${patientId}/labs`)),
        getDocs(collection(firestore, `patients/${patientId}/visits`)),
        getDocs(collection(firestore, `patients/${patientId}/invoices`)),
        getDocs(collection(firestore, `patients/${patientId}/messages`)),
        getDocs(collection(firestore, `patients/${patientId}/alerts`)),
      ]);

    const allergies = normalizeList(
      toArray(profileRaw.medicalHistory?.allergies).length
        ? toArray(profileRaw.medicalHistory?.allergies)
        : toArray(profileRaw.allergy)
    );
    const chronicDiseases = normalizeList(
      toArray(profileRaw.medicalHistory?.chronicDiseases).length
        ? toArray(profileRaw.medicalHistory?.chronicDiseases)
        : toArray(profileRaw.chronicDisease)
    );
    const currentMedications = normalizeList(toArray(profileRaw.medicalHistory?.currentMedications));
    const surgeries = normalizeList(toArray(profileRaw.medicalHistory?.surgeries));
    const familyHistory = normalizeList(toArray(profileRaw.medicalHistory?.familyHistory));
    const smokingStatus = toText(profileRaw.medicalHistory?.smokingStatus);
    const notes = toText(profileRaw.medicalHistory?.notes);
    const medicalHistoryInput: PatientProfileInput = {
      name: toText(profileRaw.name) || userData?.name || auth.currentUser?.displayName || "Demo Patient",
      age: toText(profileRaw.age),
      gender: toText(profileRaw.gender),
      phone: toText(profileRaw.phone),
      address: toText(profileRaw.address),
      bloodType: toText(profileRaw.bloodType),
      emergencyContact: toText(profileRaw.emergencyContact),
      allergies,
      chronicDiseases,
      currentMedications,
      surgeries,
      familyHistory,
      smokingStatus,
      notes,
    };

    const nextData: PortalData = {
      uid,
      patientId,
      profile: {
        name: medicalHistoryInput.name,
        email: profileRaw.email ?? userData?.email ?? auth.currentUser?.email ?? "demo.patient@example.com",
        mrn: profileRaw.mrn ?? `PT-${patientId.slice(0, 6).toUpperCase()}`,
        doctorId: toText(profileRaw.doctorId),
        age: medicalHistoryInput.age,
        gender: medicalHistoryInput.gender,
        phone: medicalHistoryInput.phone,
        address: medicalHistoryInput.address,
        bloodType: medicalHistoryInput.bloodType || "Unknown",
        allergy: toSummary(allergies),
        chronicDisease: toSummary(chronicDiseases),
        emergencyContact: medicalHistoryInput.emergencyContact || "Not set",
        permissions: {
          doctorAccess: Boolean(profileRaw.permissions?.doctorAccess),
          familyAccess: Boolean(profileRaw.permissions?.familyAccess),
        },
        medicalHistory: {
          allergies,
          chronicDiseases,
          currentMedications,
          surgeries,
          familyHistory,
          smokingStatus,
          notes,
          completed:
            Boolean(profileRaw.medicalHistory?.completed) ||
            isMedicalHistoryComplete(medicalHistoryInput),
        },
      },
      appointments: sortByOrder(
        appointmentsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Appointment, "id">) }))
      ),
      medications: sortByOrder(
        medsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Medication, "id">) }))
      ),
      labs: sortByOrder(
        labsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LabResult, "id">) }))
      ),
      visits: sortByOrder(
        visitsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Visit, "id">) }))
      ),
      invoices: sortByOrder(
        invoicesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Invoice, "id">) }))
      ),
      messages: sortByOrder(
        messagesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Message, "id">) }))
      ),
      alerts: alertsSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<DoctorAlert, "id">) }))
        .sort((a, b) => {
          const aTime = a.createdAt?.toMillis?.() ?? 0;
          const bTime = b.createdAt?.toMillis?.() ?? 0;
          return bTime - aTime;
        }),
    };

    setData(nextData);
  }, []);

  const reload = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setError("No authenticated user.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await load(uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load patient data.");
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setError("No authenticated user.");
        setLoading(false);
        return;
      }

      try {
        await reload();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load patient data.");
      }
    });

    return () => unsubscribe();
  }, [reload]);

  const toggleMedication = useCallback(
    async (medicationId: string, currentTaken: boolean) => {
      if (!data) return;
      await updateDoc(doc(firestore, `patients/${data.patientId}/medications`, medicationId), {
        taken: !currentTaken,
      });

      setData((prev) =>
        prev
          ? {
              ...prev,
              medications: prev.medications.map((m) =>
                m.id === medicationId ? { ...m, taken: !currentTaken } : m
              ),
            }
          : prev
      );
    },
    [data]
  );

  const updatePermissions = useCallback(
    async (doctorAccess: boolean, familyAccess: boolean) => {
      if (!data) return;

      await updateDoc(doc(firestore, "patients", data.patientId), {
        permissions: { doctorAccess, familyAccess },
      });

      setData((prev) =>
        prev
          ? {
              ...prev,
              profile: {
                ...prev.profile,
                permissions: { doctorAccess, familyAccess },
              },
            }
          : prev
      );
    },
    [data]
  );

  const saveProfile = useCallback(
    async (input: PatientProfileInput) => {
      if (!data) return;

      const normalized: PatientProfileInput = {
        name: input.name.trim(),
        age: input.age.trim(),
        gender: input.gender.trim(),
        phone: input.phone.trim(),
        address: input.address.trim(),
        bloodType: input.bloodType.trim(),
        emergencyContact: input.emergencyContact.trim(),
        allergies: normalizeList(input.allergies),
        chronicDiseases: normalizeList(input.chronicDiseases),
        currentMedications: normalizeList(input.currentMedications),
        surgeries: normalizeList(input.surgeries),
        familyHistory: normalizeList(input.familyHistory),
        smokingStatus: input.smokingStatus.trim(),
        notes: input.notes.trim(),
      };

      const completed = isMedicalHistoryComplete(normalized);

      await setDoc(
        doc(firestore, "patients", data.patientId),
        {
          name: normalized.name || data.profile.name,
          doctorId: data.profile.doctorId,
          age: normalized.age,
          gender: normalized.gender,
          phone: normalized.phone,
          address: normalized.address,
          bloodType: normalized.bloodType,
          emergencyContact: normalized.emergencyContact,
          allergy: toSummary(normalized.allergies),
          chronicDisease: toSummary(normalized.chronicDiseases),
          medicalHistory: {
            allergies: normalized.allergies,
            chronicDiseases: normalized.chronicDiseases,
            currentMedications: normalized.currentMedications,
            surgeries: normalized.surgeries,
            familyHistory: normalized.familyHistory,
            smokingStatus: normalized.smokingStatus,
            notes: normalized.notes,
            completed,
            updatedAt: new Date(),
          },
        },
        { merge: true }
      );

      await setDoc(
        doc(firestore, "users", data.uid),
        {
          name: normalized.name || data.profile.name,
          updatedAt: new Date(),
        },
        { merge: true }
      );

      setData((prev) =>
        prev
          ? {
              ...prev,
              profile: {
                ...prev.profile,
                name: normalized.name || prev.profile.name,
                age: normalized.age,
                gender: normalized.gender,
                phone: normalized.phone,
                address: normalized.address,
                bloodType: normalized.bloodType || "Unknown",
                emergencyContact: normalized.emergencyContact || "Not set",
                allergy: toSummary(normalized.allergies),
                chronicDisease: toSummary(normalized.chronicDiseases),
                medicalHistory: {
                  allergies: normalized.allergies,
                  chronicDiseases: normalized.chronicDiseases,
                  currentMedications: normalized.currentMedications,
                  surgeries: normalized.surgeries,
                  familyHistory: normalized.familyHistory,
                  smokingStatus: normalized.smokingStatus,
                  notes: normalized.notes,
                  completed,
                },
              },
            }
          : prev
      );
    },
    [data]
  );

  const quickBook = useCallback(async () => {
    if (!data) return;

    const newAppointment = {
      doctor: "Dr. Reem Mostafa",
      specialty: "Neurology",
      date: "2026-03-08",
      time: "11:00 AM",
      status: "pending" as const,
      sortOrder: 0,
    };

    const created = await addDoc(
      collection(firestore, `patients/${data.patientId}/appointments`),
      newAppointment
    );

    setData((prev) =>
      prev
        ? {
            ...prev,
            appointments: [{ id: created.id, ...newAppointment }, ...prev.appointments],
          }
        : prev
    );
  }, [data]);

  const markAlertRead = useCallback(
    async (alertId: string) => {
      if (!data) return;
      await updateDoc(doc(firestore, `patients/${data.patientId}/alerts`, alertId), {
        readAt: serverTimestamp(),
      });

      setData((prev) =>
        prev
          ? {
              ...prev,
              alerts: prev.alerts.map((a) =>
                a.id === alertId ? { ...a, readAt: new Date() } : a
              ),
            }
          : prev
      );
    },
    [data]
  );

  const stats = useMemo(() => {
    if (!data) {
      return { paidTotal: 0, dueTotal: 0, takenToday: 0 };
    }

    return {
      paidTotal: data.invoices.filter((i) => i.paid).reduce((sum, i) => sum + i.amount, 0),
      dueTotal: data.invoices.filter((i) => !i.paid).reduce((sum, i) => sum + i.amount, 0),
      takenToday: data.medications.filter((m) => m.taken).length,
    };
  }, [data]);

  return {
    data,
    stats,
    loading,
    error,
    reload,
    toggleMedication,
    updatePermissions,
    saveProfile,
    buildProfileInput,
    quickBook,
    markAlertRead,
  };
}
