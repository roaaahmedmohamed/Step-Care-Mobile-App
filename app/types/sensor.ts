// export interface SensorData {
//   patientId: string;      // جديد
//   leg: "right" | "left";  // جديد
//   abnormal_fsr: "YES" | "NO";
//   abnormal_imu: "YES" | "NO";
//   detection: string;
//   fsr: number;
//   fsr_abnormal_count: number;
//   imu_abnormal_count: number;
//   phase: "STANCE" | "SWING";
//   pitch: number;
//   roll: number;
//   step_interval: number;
// }
export interface SensorData {
  patientId: string;
  leg: "right" | "left";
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
}