# ECHO CLASS

A full-stack academic and campus management platform with a **Node.js/Express + MongoDB** backend, a **React + Vite** web app, and an **Expo / React Native** mobile app.

## Features

- **Authentication & Security** — JWT authentication, password recovery via SMTP, TOTP-based 2FA (`otplib`), and account security controls (`/api/auth`, `/api/security`).
- **Academic & Teaching Management** — Sessions, rosters, and academic workflows (`/api/academic`, `/api/people`, `/api/data`).
- **Coursework** — Assignments, submissions, and grading (`/api/coursework`).
- **Communications & Push Notifications** — Announcements, messaging, and Expo push device registration (`/api/communications`, `/api/communications/push/devices`).
- **Feedback & Cases** — Feedback collection and case tracking (`/api/feedback`, `/api/cases`).
- **Administration** — Administrative controls and management endpoints (`/api/admin`).
- **Private File Storage** — Controlled file access backed by UploadThing with image/PDF processing (`sharp`, `pdf-lib`) (`/api/files`).
- **AI Academic Assistant** — Optional OpenAI / OpenAI-compatible assistant integration (`/api/assistant`).

## Repository Structure

```text
ECHO_CLASS/
├── backend/     # Express 5 + TypeScript + MongoDB (Mongoose) API server
├── web/         # React 19 + Vite + TypeScript + MUI / Tailwind CSS web app
├── mobile/      # Expo SDK 58 + React Native + Expo Router mobile app
└── .github/     # CI workflows
```

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Node.js, TypeScript, Express 5, MongoDB (Mongoose), JWT, bcryptjs, Nodemailer, otplib, UploadThing, Sharp, pdf-lib |
| **Web** | React 19, TypeScript, Vite, React Router 7, MUI, Tailwind CSS 4, Axios, Playwright |
| **Mobile** | Expo 58, React Native 0.88, Expo Router, React 19, TypeScript, Expo Notifications, Expo Secure Store, Jest |

## Prerequisites

- **Node.js** `22.13+`, `24.3+`, or `26+` (required by `mobile`)
- **npm**
- **MongoDB** (local instance or MongoDB Atlas URI)
- **Expo Go** or Android/iOS build tooling for running `mobile`

## Getting Started

Copy each app's `.env.example` to `.env` and fill in your local values before starting. Never commit real `.env` files or credentials.

### 1. Backend (`backend/`)

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

The API runs on `http://localhost:5000` by default.

Optional scripts:
- `npm run seed` — Seed initial data
- `npm run build` — Compile TypeScript to `dist/`
- `npm start` — Run compiled server (`dist/index.js`)

### 2. Web (`web/`)

```bash
cd web
cp .env.example .env
npm install
npm run dev
```

The web dev server runs on `http://localhost:5173` and connects to `VITE_API_URL` (`http://localhost:5000/api` by default).

### 3. Mobile (`mobile/`)

```bash
cd mobile
cp .env.example .env
npm install
npm start
```

Additional commands:
- `npm run android:go` — Forward ports `5000` and `8081` via `adb reverse` and launch Expo Go on Android
- `npm run android` / `npm run ios` / `npm run web` — Run native or web targets

> **Note:** Android Firebase builds reference `mobile/google-services.json`. Supply your own Firebase configuration for your project before building native apps.

## Environment Variables

See each app's `.env.example` for the full list:

- **`backend/.env.example`**: `PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN`, `MONGODB_DNS_SERVERS`, `FILE_SCANNER_KIND`, `FILE_SCANNER_PATH`, `PRIVATE_FILES_CLEANUP_ENABLED`, `PUSH_EXPO_ACCESS_TOKEN`, `PUSH_TOKEN_KEY`, `FILE_STORAGE_PROVIDER`, `UPLOADTHING_TOKEN`, `SMTP_*`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_BASE_URL`
- **`web/.env.example`**: `VITE_API_URL`
- **`mobile/.env.example`**: `EXPO_PUBLIC_API_URL`, `EXPO_NO_REDIRECT_PAGE`

## Testing & Verification

### Backend
```bash
cd backend
npm test          # Build + unit tests
npm run test:db   # Build + disposable MongoDB tests
```

### Web
```bash
cd web
npm run lint
npm run build
npm test          # Unit tests (builds backend first)
npm run test:browser
```

### Mobile
```bash
cd mobile
npm run lint
npm run typecheck
npm test
```

## License

See [mobile/LICENSE](mobile/LICENSE) for mobile package licensing details. Add a root license file if you plan to distribute this repository publicly.
