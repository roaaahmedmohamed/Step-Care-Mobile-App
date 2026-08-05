# StepCare

StepCare is a mobile health monitoring app built with Expo and React Native. It connects doctors and patients around gait analysis, sensor readings, medical history, real-time chat, and doctor alerts in one clean workflow.

The app is designed for rehabilitation and follow-up scenarios where clinicians need quick visibility into patient stability, abnormal movement signals, and daily progress.

## Preview

| Login | Register | Doctor Dashboard |
| --- | --- | --- |
| <img src="app-examples/Login%20page.jpeg" width="220" alt="Login screen" /> | <img src="app-examples/Register%20page.jpeg" width="220" alt="Register screen" /> | <img src="app-examples/Doctor%20home%20%281%29.jpeg" width="220" alt="Doctor dashboard" /> |

| Patient Details | Sensor Analysis | Patient Portal |
| --- | --- | --- |
| <img src="app-examples/Patient%20details%20from%20doctor%20view%20%281%29.jpeg" width="220" alt="Patient details from doctor view" /> | <img src="app-examples/Change%20between%20left%20and%20right%20legs%20data.jpeg" width="220" alt="Left and right leg sensor data" /> | <img src="app-examples/Patient%20details%20from%20patient%20view%20%281%29.jpeg" width="220" alt="Patient portal" /> |

| Chat | Arabic Mode | Dark Mode |
| --- | --- | --- |
| <img src="app-examples/chat.jpeg" width="220" alt="Chat screen" /> | <img src="app-examples/Example%20of%20arabic%20mode.jpeg" width="220" alt="Arabic mode" /> | <img src="app-examples/example%20of%20dark%20mode.jpeg" width="220" alt="Dark mode" /> |

## Features

- Role-based experience for doctors and patients.
- Firebase Authentication for secure login and registration.
- Doctor dashboard with patient list, stability score, abnormal signal rate, and risk status.
- Patient details screen with gait indicators, FSR trend, pitch vs roll charts, and left/right leg switching.
- Patient portal for profile, medical history, daily progress, alerts, and chat access.
- Real-time doctor-patient chat powered by Firestore.
- Doctor alerts and instructions with urgent/info priority.
- Push notification support for new chat messages through Firebase Cloud Functions and Expo push.
- Arabic and English language toggle.
- Light and dark theme support.
- File-based routing with Expo Router.

## Tech Stack

- Expo 54
- React Native 0.81
- React 19
- TypeScript
- Expo Router
- Firebase Authentication
- Cloud Firestore
- Firebase Cloud Functions
- Expo Notifications
- React Native Chart Kit
- React Native SVG
- Expo Vector Icons

## Project Structure

```text
app/              App screens and Expo Router routes
components/       Shared UI components
hooks/            Data, theme, and language hooks
services/         Chat, push, and app service helpers
functions/        Firebase Cloud Functions
assets/           App icons and images
app-examples/     Screenshots used in this README
```

## Getting Started

### Prerequisites

- Node.js
- npm
- Expo CLI through `npx`
- Firebase project with Authentication and Cloud Firestore enabled
- Android Studio or Expo Go for mobile testing

### Installation

```bash
npm install
```

### Run the app

```bash
npm start
```

Then choose one of the Expo options:

- Android emulator
- iOS simulator
- Expo Go
- Web preview

Run directly on Android:

```bash
npm run android
```

Run on web:

```bash
npm run web
```

## Firebase Setup

The app uses Firebase for authentication, Firestore data, chat, alerts, and cloud functions.

1. Create a Firebase project.
2. Enable Email/Password Authentication.
3. Create the required Firestore collections for users, patients, sensor readings, chats, messages, and alerts.
4. Add your Firebase client configuration in `firebase.ts`.
5. Review and deploy Firestore rules from `firestore.rules`.
6. Deploy Cloud Functions from the `functions/` directory if you want unread counters and push notifications for chat messages.

Install Cloud Functions dependencies:

```bash
cd functions
npm install
```

Deploy functions:

```bash
firebase deploy --only functions
```

Deploy Firestore rules:

```bash
firebase deploy --only firestore:rules
```

## Available Scripts

```bash
npm start
npm run android
npm run ios
npm run web
npm run lint
```

## Core Screens

- Login and registration
- Doctor dashboard
- Patient monitoring details
- Sensor charts and gait analysis
- Patient profile and medical history
- Doctor-patient chat
- Doctor alerts
- Arabic mode and theme switching

## Notes

- This project is configured for portrait mobile usage.
- The Android package name is `com.farah_123456.myFirstApp`.
- Screenshots are stored in `app-examples/` and referenced with relative paths for GitHub rendering.
- Firebase credentials and environment-specific secrets should not be committed publicly.

## License

This project is currently private and intended for educational and demonstration purposes.
