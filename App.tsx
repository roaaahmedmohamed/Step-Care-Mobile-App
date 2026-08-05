import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import DoctorHome from "./app/doctor-home";
import PatientDetails from "./app/patient-details";

// تعريف أنواع التنقل
export type RootStackParamList = {
  DoctorHome: undefined;
  PatientDetails: { patientId: string; readings: any[] };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="DoctorHome">
        <Stack.Screen
          name="DoctorHome"
          component={DoctorHome}
          options={{ title: "Patients Monitoring" }}
        />
        <Stack.Screen
          name="PatientDetails"
          component={PatientDetails}
          options={{ title: "Patient Details" }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}