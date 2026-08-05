// import { useEffect, useState } from "react";
// import { ref, onValue } from "firebase/database";
// import { SensorData } from "@/app/types/sensor";
// import { db } from "../firebase";

// interface UseSensorDataResult {
//   data: SensorData[];
//   loading: boolean;
//   error: string | null;
// }

// const toReading = (item: unknown): SensorData | null => {
//   if (typeof item !== "object" || item === null) return null;

//   const raw = item as Record<string, unknown>;
//   const candidate =
//     typeof raw.data === "object" && raw.data !== null
//       ? (raw.data as Record<string, unknown>)
//       : typeof raw.payload === "object" && raw.payload !== null
//         ? (raw.payload as Record<string, unknown>)
//         : raw;

//   if (
//     !("fsr" in candidate) ||
//     !("pitch" in candidate) ||
//     !("roll" in candidate) ||
//     !("phase" in candidate)
//   ) {
//     return null;
//   }

//   return {
//     patientId: String(candidate.patientId ?? "Unknown"),  // جديد
//     leg: candidate.leg === "right" ? "right" : "left",    // جديد، افتراضي left لو مش موجود
//     abnormal_fsr: String(candidate.abnormal_fsr ?? "NO") === "YES" ? "YES" : "NO",
//     abnormal_imu: String(candidate.abnormal_imu ?? "NO") === "YES" ? "YES" : "NO",
//     detection: String(candidate.detection ?? "normal"),
//     fsr: Number(candidate.fsr ?? 0),
//     fsr_abnormal_count: Number(candidate.fsr_abnormal_count ?? 0),
//     imu_abnormal_count: Number(candidate.imu_abnormal_count ?? 0),
//     phase: String(candidate.phase ?? "STANCE") === "SWING" ? "SWING" : "STANCE",
//     pitch: Number(candidate.pitch ?? 0),
//     roll: Number(candidate.roll ?? 0),
//     step_interval: Number(candidate.step_interval ?? 0),
//   };
// };

// export default function useSensorData(): UseSensorDataResult {
//   const [data, setData] = useState<SensorData[]>([]);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState<string | null>(null);

//   useEffect(() => {
//     const sensorRef = ref(db, "sensor-data");
//     const unsubscribe = onValue(sensorRef, (snapshot) => {
//       const val = snapshot.val();

//       if (!val || typeof val !== "object") {
//         setData([]);
//         setError("No data found in /sensor-data");
//         setLoading(false);
//         return;
//       }

//       const records = Object.entries(val as Record<string, unknown>)
//         .sort(([a], [b]) => a.localeCompare(b))
//         .map(([, item]) => toReading(item))
//         .filter((item): item is SensorData => item !== null);

//       if (records.length === 0) {
//         setData([]);
//         setError("Unsupported format in /sensor-data");
//       } else {
//         setData(records);
//         setError(null);
//       }

//       setLoading(false);
//     });

//     return () => unsubscribe();
//   }, []);

//   return { data, loading, error };
// }

//====================================second======================================

// import { useEffect, useState } from "react";
// import { ref, onValue } from "firebase/database";
// import { db } from "../firebase";
// import { SensorData } from "../app/types/sensor";


// interface UseSensorDataResult {
//   data: SensorData[];
//   loading: boolean;
//   error: string | null;
// }

// const toReading = (item: unknown): SensorData | null => {
//   if (typeof item !== "object" || item === null) return null;

//   const raw = item as Record<string, unknown>;
//   const candidate =
//     typeof raw.data === "object" && raw.data !== null
//       ? (raw.data as Record<string, unknown>)
//       : typeof raw.payload === "object" && raw.payload !== null
//       ? (raw.payload as Record<string, unknown>)
//       : raw;

//   if (!("fsr" in candidate) || !("pitch" in candidate) || !("roll" in candidate) || !("phase" in candidate))
//     return null;

//   return {
//   patientId: candidate.patientId ? String(candidate.patientId) : "Patient-" + Date.now(),
//   leg: candidate.leg === "right" ? "right" : "left",
//   abnormal_fsr: String(candidate.abnormal_fsr ?? "NO") === "YES" ? "YES" : "NO",
//   abnormal_imu: String(candidate.abnormal_imu ?? "NO") === "YES" ? "YES" : "NO",
//   detection: String(candidate.detection ?? "normal"),
//   fsr: Number(candidate.fsr ?? 0),
//   fsr_abnormal_count: Number(candidate.fsr_abnormal_count ?? 0),
//   imu_abnormal_count: Number(candidate.imu_abnormal_count ?? 0),
//   phase: String(candidate.phase ?? "STANCE") === "SWING" ? "SWING" : "STANCE",
//   pitch: Number(candidate.pitch ?? 0),
//   roll: Number(candidate.roll ?? 0),
//   step_interval: Number(candidate.step_interval ?? 0),
//   timestamp: candidate.timestamp ? Number(candidate.timestamp) : undefined,
// };
// };

// export default function useSensorData(): UseSensorDataResult {
//   const [data, setData] = useState<SensorData[]>([]);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState<string | null>(null);

//   useEffect(() => {
//     const sensorRef = ref(db, "sensor-data");

//     const unsubscribe = onValue(sensorRef, (snapshot) => {
//       const val = snapshot.val();

//       if (!val || typeof val !== "object") {
//         setData([]);
//         setError("No data found in /sensor-data");
//         setLoading(false);
//         return;
//       }

//       const records = Object.entries(val as Record<string, unknown>)
//         .sort(([a], [b]) => a.localeCompare(b))
//         .map(([, item]) => toReading(item))
//         .filter((item): item is SensorData => item !== null);

//       if (records.length === 0) {
//         setData([]);
//         setError("Unsupported format in /sensor-data");
//       } else {
//         setData(records);
//         setError(null);
//       }

//       setLoading(false);
//     });

//     return () => unsubscribe();
//   }, []);

//   return { data, loading, error };
// }
//================================third==================================

import { useEffect, useState } from "react";
import { ref, onValue } from "firebase/database";
import { db } from "../firebase";
import { SensorData } from "../app/types/sensor";

interface UseSensorDataResult {
  data: SensorData[];
  loading: boolean;
  error: string | null;
}

// ================================
// Convert Firebase record to SensorData
// ================================
const toReading = (item: unknown): SensorData | null => {
  if (typeof item !== "object" || item === null) return null;

  const rawItem = item as Record<string, unknown>;
  const candidate = rawItem.raw ? (rawItem.raw as Record<string, unknown>) : rawItem;

  if (!("fsr" in candidate) || !("pitch" in candidate) || !("roll" in candidate) || !("phase" in candidate))
    return null;

  return {
    patientId: rawItem.patientId ? String(rawItem.patientId) : "Patient-" + Date.now(),
    leg: (String(rawItem.leg ?? "left").toLowerCase() === "right" ? "right" : "left"),
    abnormal_fsr: String(candidate.abnormal_fsr ?? "no").toLowerCase() === "yes" ? "YES" : "NO",
    abnormal_imu: String(candidate.abnormal_imu ?? "no").toLowerCase() === "yes" ? "YES" : "NO",
    detection: String(candidate.detection ?? "normal"),
    fsr: Number(candidate.fsr ?? 0),
    fsr_abnormal_count: Number(candidate.fsr_abnormal_count ?? 0),
    imu_abnormal_count: Number(candidate.imu_abnormal_count ?? 0),
    phase: String(candidate.phase ?? "STANCE").toUpperCase() === "SWING" ? "SWING" : "STANCE",
    pitch: Number(candidate.pitch ?? 0),
    roll: Number(candidate.roll ?? 0),
    step_interval: Number(candidate.step_interval ?? 0),
    timestamp: rawItem.timestamp ? Number(rawItem.timestamp) : undefined,
  };
};

// ================================
// Hook: useSensorData
// ================================
export default function useSensorData(): UseSensorDataResult {
  const [data, setData] = useState<SensorData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const sensorRef = ref(db, "sensor-data");

    const unsubscribe = onValue(sensorRef, (snapshot) => {
      const val = snapshot.val();

      if (!val || typeof val !== "object") {
        setData([]);
        setError("No data found in /sensor-data");
        setLoading(false);
        return;
      }

      const records: SensorData[] = [];

      // ================================
      // Loop over patient → date → LEFT/RIGHT → records
      // ================================
      Object.values(val).forEach((patientObj: any) => {
        Object.values(patientObj).forEach((dateObj: any) => {
          Object.values(dateObj).forEach((legObj: any) => {
            Object.values(legObj).forEach((record: any) => {
              const reading = toReading(record);
              if (reading) records.push(reading);
            });
          });
        });
      });

      if (records.length === 0) {
        setData([]);
        setError("Unsupported format in /sensor-data");
      } else {
        setData(records);
        setError(null);
      }

      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return { data, loading, error };
}