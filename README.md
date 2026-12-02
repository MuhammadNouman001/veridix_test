# Clinic Appointment Booker

A full-stack clinic appointment booking application built with **Django REST Framework** (SQLite) and **Next.js** (TypeScript + Tailwind CSS).

---

## How to Start Both Apps

### 1. Backend (`clinic_backend`)
```bash
cd clinic_backend
source venv/bin/activate
python manage.py migrate
python manage.py runserver
```
Backend runs at `http://localhost:8000`.

### 2. Frontend (`clinic_frontend`)
Create `.env.local` (if not already present — see `.env.example`):
```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```
Then install dependencies (if needed) and start the dev server:
```bash
cd clinic_frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:3000`.

---
