// // hooks/usePatientData.ts
// import { useEffect, useState } from "react";
// import { ref, onValue, query, limitToLast } from "firebase/database";
// import { db } from "../firebase";

// export interface PatientData {
//   patientId: string;
//   leg: "right" | "left";
//   fsr: number;
//   pitch: number;
//   roll: number;
//   phase: string;
//   abnormal_fsr: string;
//   abnormal_imu: string;
//   detection: string;
//   fsr_abnormal_count: number;
//   imu_abnormal_count: number;
// }

// export const usePatientData = (patientId: string) => {
//   const [data, setData] = useState<PatientData | null>(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState<string | null>(null);

//   useEffect(() => {
//     if (!patientId) {
//       setData(null);
//       setLoading(false);
//       setError("Missing patientId.");
//       return;
//     }

//     setLoading(true);
//     setError(null);
//     const patientRef = ref(db, `/${patientId}`);
//     const dataRef =
//       patientId === "sensor-data" ? query(patientRef, limitToLast(20)) : patientRef;

//     const unsubscribe = onValue(dataRef, (snapshot) => {
//       const val = snapshot.val();
//       if (!val) {
//         setData(null);
//         setError(`No data at path: /${patientId}`);
//         setLoading(false);
//         return;
//       }

//       const asReading = (item: unknown): PatientData | null => {
//         if (typeof item !== "object" || item === null) return null;
//         const direct = item as Record<string, unknown>;
//         const candidate =
//           typeof direct.data === "object" && direct.data !== null
//             ? (direct.data as Record<string, unknown>)
//             : typeof direct.payload === "object" && direct.payload !== null
//               ? (direct.payload as Record<string, unknown>)
//               : direct;

//        if (
//     "fsr" in candidate &&
//     "pitch" in candidate &&
//     "roll" in candidate &&
//     "phase" in candidate &&
//     "patientId" in candidate &&
//     "leg" in candidate
//   ) {
//     return candidate as unknown as PatientData;
//   }
//   return null;
// };

//       const directReading = asReading(val);

//       if (directReading) {
//         setData(directReading);
//         setError(null);
//       } else if (typeof val === "object") {
//         const entries = Object.entries(val as Record<string, unknown>).sort(
//           ([a], [b]) => a.localeCompare(b)
//         );
//         const records = entries
//           .map(([, item]) => asReading(item))
//           .filter((item): item is PatientData => item !== null);

//         if (records.length > 0) {
//           setData(records[records.length - 1]);
//           setError(null);
//         } else {
//           setData(null);
//           setError(`Unsupported data format at path: /${patientId}`);
//         }
//       } else {
//         setData(null);
//         setError(`Unsupported data format at path: /${patientId}`);
//       }

//       setLoading(false);
//     });
//     return () => unsubscribe();
//   }, [patientId]);

//   return { data, loading, error };
// };

//==================================================================================================
import { useEffect, useState } from "react";
import { ref, onValue } from "firebase/database";
import { db } from "../firebase";

export interface PatientData {
  patientId: string;
  leg: "left" | "right";
  fsr: number;
  pitch: number;
  roll: number;
  phase: "STANCE" | "SWING";
  abnormal_fsr: "YES" | "NO";
  abnormal_imu: "YES" | "NO";
  detection: string;
  fsr_abnormal_count: number;
  imu_abnormal_count: number;
  step_interval: number;
  timestamp?: number;
  dateKey?: string;
}

interface UsePatientDataResult {
  data: PatientData[];
  loading: boolean;
  error: string | null;
}

// ================================
// Parse single reading
// ================================
const parseReading = (
  item: unknown,
  patientId: string,
  leg: "left" | "right",
  dateKey?: string
): PatientData | null => {
  if (!item || typeof item !== "object") return null;

  const obj = item as any;

  const raw = obj.raw ?? obj;

  if (raw.fsr == null || raw.pitch == null || raw.roll == null || raw.phase == null) return null;

  return {
    patientId,
    leg,
    fsr: Number(raw.fsr),
    pitch: Number(raw.pitch),
    roll: Number(raw.roll),
    phase: raw.phase === "SWING" ? "SWING" : "STANCE",
    abnormal_fsr: String(raw.abnormal_fsr ?? "NO").toUpperCase() === "YES" ? "YES" : "NO",
    abnormal_imu: String(raw.abnormal_imu ?? "NO").toUpperCase() === "YES" ? "YES" : "NO",
    detection: String(raw.detection ?? "normal"),
    fsr_abnormal_count: Number(raw.fsr_abnormal_count ?? 0),
    imu_abnormal_count: Number(raw.imu_abnormal_count ?? 0),
    step_interval: Number(raw.step_interval ?? 0),
    timestamp: obj.timestamp ? Number(obj.timestamp) : undefined,
    dateKey,
  };
};

// ================================
// Hook
// ================================
export const usePatientData = (patientId: string): UsePatientDataResult => {
  const [data, setData] = useState<PatientData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!patientId) {
      setData([]);
      setLoading(false);
      setError("Missing patientId.");
      return;
    }

    const patientRef = ref(db, `sensor-data/${patientId}`);
    const unsubscribe = onValue(patientRef, (snapshot) => {
      const val = snapshot.val();
      if (!val || typeof val !== "object") {
        setData([]);
        setError(`No data found for patient ${patientId}`);
        setLoading(false);
        return;
      }

      const records: PatientData[] = [];

      // ================================
      // Loop over date -> LEFT/RIGHT -> records
      // ================================
      Object.entries(val).forEach(([dateKey, dateObj]: [string, any]) => {
        if (!dateObj || typeof dateObj !== "object") return;

        Object.entries(dateObj).forEach(([legKey, legObj]) => {
          const leg = legKey.toLowerCase() === "right" ? "right" : "left";
          if (!legObj) return;

          // legObj ممكن يكون array أو object
          const recordsArray = Array.isArray(legObj) ? legObj : Object.values(legObj);

          recordsArray.forEach((record: any) => {
            const reading = parseReading(record, patientId, leg, dateKey);
            if (reading) records.push(reading);
          });
        });
      });

      records.sort((a, b) => {
        const aTime = a.timestamp ?? 0;
        const bTime = b.timestamp ?? 0;

        if (aTime && bTime && aTime !== bTime) {
          return aTime - bTime;
        }

        const aDate = a.dateKey ?? "";
        const bDate = b.dateKey ?? "";
        if (aDate !== bDate) {
          return aDate.localeCompare(bDate);
        }

        return a.leg.localeCompare(b.leg);
      });

      if (records.length === 0) {
        setData([]);
        setError(`No valid readings found for patient ${patientId}`);
      } else {
        setData(records);
        setError(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [patientId]);

  return { data, loading, error };
};
