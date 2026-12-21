# ECHO CLASS Setup and Assessment Guide

## 1. Prerequisites

Install **Node.js 24.3 or newer** on the Node 24 line, including npm. In PowerShell, verify with:

```powershell
node --version
npm.cmd --version
```

On macOS or Linux, replace `npm.cmd` and `npx.cmd` with `npm` and `npx`.

Extract the project or open the supplied Git checkout. The project root contains `backend`, `web`, `mobile`, and `docs`. The first setup requires internet access for packages and the MongoDB server binary.

## 2. Start the Backend and Import All Demo Records

### Terminal 1

Open PowerShell in the project root and run the following commands in order:

```powershell
cd backend
npm.cmd ci
npm.cmd run build
node scripts/assessment.cjs
```

The last command starts a temporary local MongoDB replica set, imports the complete JSON dataset, and starts the API. You do not need to install MongoDB manually, create an Atlas account, fill in a backend `.env` file, or enter records individually.

Keep this terminal open. Wait for **“Assessment API ready”**, then open `http://localhost:5000/api/ready` and check that `ready` is `true` and `database` is connected.

## 3. Start the Web Application

### Terminal 2

Open a second PowerShell terminal in the project root and run:

```powershell
cd web
npm.cmd ci
npm.cmd run dev -- --strictPort
```

Open `http://localhost:5173` and choose the sign-in option. The web app uses `http://localhost:5000/api` by default. If an existing local configuration points elsewhere, set `VITE_API_URL` to `http://localhost:5000/api` in Terminal 2 before starting Vite.

## 4. Sign In with Demo Accounts

The shared demo password is **`Password@123`**.

| Role | Email |
| --- | --- |
| Super Admin | `superadmin@echoclass.com` |
| ESU University Admin | `admin@esu.lk` |
| ESU Lecturer | `lecturer001@esu.lk` |
| ESU Student | `student001@esu.lk` |
| ABC University Admin | `admin@abc.lk` |
| ABC Lecturer | `lecturer001@abc.lk` |
| ABC Student | `student001@abc.lk` |

Each university also has a `lecturer002` account and `student001` through `student020` accounts at its own domain.

## 5. Assess the Application

### Super Admin and University Admin

Sign in as Super Admin and check that **ESU Demo University** and **ABC Demo Campus** appear. Sign in as each University Admin and check that the academic structure and user lists contain records for that university.

### Lecturer and Student

Sign in as the ESU Lecturer and open the teaching or classes area. Three subjects are allocated to this lecturer in the ESU software engineering class. Create an announcement or assignment for the class. Sign in as the ESU Student and check the corresponding view.

The workbook seeds accounts, academic structure, and teaching allocations. Create timetable, attendance, and coursework activity during assessment. The teaching allocations start on **1 September 2026**. For an assessment date before then, create an allocation active on that date.

### Optional Integrations

Email delivery, file uploads, the AI chatbot, and mobile push require their own provider configuration. See `backend/.env.example` for available settings and `docs/phase5/PHASE5_DEPLOYMENT.md` for private file setup. The assessment launcher does not load backend `.env` files.

## 6. Android Mobile Setup

### Terminal 3

Keep the backend running. Use **Expo Go** compatible with **SDK 58**. Connect the computer and phone to the same Wi-Fi network or hotspot. Open a third terminal at the project root:

```powershell
cd mobile
npm.cmd ci
Copy-Item .env.example .env.local
npx.cmd expo start --go --lan
```

Run the copy command on a fresh checkout. If `.env.local` already exists, leave `EXPO_PUBLIC_API_URL` blank for local Expo Go. Metro forwards requests to the API on the computer.

Scan the QR code with Expo Go and sign in as a Lecturer or Student. If the phone cannot connect, check that the firewall allows Node.js on the private network and that devices on the network can communicate.

## 7. Troubleshooting and Shutdown

- The first MongoDB download may take several minutes. If a compatible server binary is already available locally, set `MONGOMS_SYSTEM_BINARY` to the absolute path of `mongod` or `mongod.exe` before starting the launcher.
- If port `5000` or `5173` is in use, stop the other process using it and retry.
- For web sign-in issues, verify the readiness URL (`http://localhost:5000/api/ready`) and open the site at `http://localhost:5173`.
- Use the `.cmd` commands above if PowerShell blocks `npm.ps1` or `npx.ps1`.
- Press `Ctrl+C` in the running terminals when finished. Each launch creates a fresh database from the JSON. Changes made during assessment last for that run.

## 8. Seed Data Format

The file `backend/src/seed/assessment-data.json` contains the synthetic data from the Excel workbook, including:

- 2 universities
- 4 lecturers
- 40 students
- 12 teaching allocations

JSON is the input to the loader. The loader resolves the record relationships using the current database models and stores passwords as bcrypt hashes.
