import React from "react";
import { Dimensions } from "react-native";
import { LineChart } from "react-native-chart-kit";
import { SensorData } from "../types/sensor";

const screenWidth = Dimensions.get("window").width;

interface Props {
  data: SensorData[];
}

export default function FSRChart({ data }: Props) {
  const fsrData = data.map((d) => d.fsr).slice(-10);

  return (
    <LineChart
      data={{
        labels: fsrData.map((_, i) => i.toString()),
        datasets: [{ data: fsrData }],
      }}
      width={screenWidth - 20}
      height={200}
    />
  );
}