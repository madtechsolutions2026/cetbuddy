# CetBuddy Platform - Complete Setup Guide

This guide covers setting up the centralized CetBuddy platform across all modules:
1. Centralized Backend & MySQL Database
2. Admin Web Portal
3. React Native Mobile Application (Android / iOS / Expo)

---

## Prerequisites

- **Node.js**: v18.x or v20+ (tested on v24)
- **npm** or **yarn**
- **MySQL**: (Optional for local development; if MySQL is not running, the backend automatically operates on the self-contained embedded engine without requiring extra setup).

---

## 1. Centralized Backend Setup

```bash
# Navigate to backend directory
cd backend

# Install dependencies
npm install

# Configure environment variables
# Copy .env.example to .env
cp .env.example .env

# Run database seeder (populates questions, previous papers, formulas, demo accounts)
npm run seed

# Start development server
npm run dev
# Or production server
npm start
```

The backend starts at `http://localhost:5000`.
Health check: `http://localhost:5000/api/health`.

### MySQL Database Setup (Optional)
If using an external or local MySQL service:
1. Ensure MySQL is running on port 3306.
2. Update `MYSQL_USER`, `MYSQL_PASSWORD`, and `MYSQL_DATABASE` in `backend/.env`.
3. The server automatically runs `schema.mysql.sql` upon connection and creates all 36 relational tables and constraints.

---

## 2. Admin Web Portal Setup

```bash
# Navigate to admin directory
cd admin

# Install dependencies
npm install

# Start Vite development server
npm run dev

# Or build for production
npm run build
```

The Admin portal runs on `http://localhost:3000`.

### Default Admin Credentials:
- **Email**: `admin@cetbuddy.com`
- **Password**: `Admin@123`

---

## 3. Mobile Application Setup (Expo / React Native)

```bash
# Navigate to mobile directory
cd mobile

# Install dependencies
npm install

# Start Expo development server
npx expo start
```

### Running on Android / iOS:
- Press `a` in the terminal to open the **Android Emulator**.
- Press `i` to open the **iOS Simulator** (on macOS).
- Press `w` to run in the **Web Browser**.
- Or scan the displayed QR code with the **Expo Go** app on your physical Android or iPhone device!

### Demo Login Accounts:
- **Student**: `student@cetbuddy.com` / `Student@123` (Rohit Kumar, AP EAPCET MPC)
- **Tutor**: `tutor@cetbuddy.com` / `Tutor@123` (Dr. Kavya R, Approved)
- **Teacher**: `teacher@cetbuddy.com` / `Teacher@123` (Sri Chaitanya Faculty)

