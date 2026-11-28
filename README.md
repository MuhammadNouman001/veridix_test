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

## What Is Finished

- **Backend (Django + DRF + SQLite)**
  - `Appointment` model (`id`, `doctor`, `patient_name`, `patient_phone`, `date`, `start_time`, `duration_minutes`, `reason`, `status`, `created_at`).
  - Fixed list of 3 doctors (`Dr. Ahmed Khan`, `Dr. Fatima Noor`, `Dr. Ali Raza`) shared across backend and frontend.
  - Clinic rules enforced on the API:
    - Open **Monday – Saturday**, **9:00 AM – 5:00 PM** (Sundays blocked).
    - Variable appointment intervals (**15, 30, 45, 60 mins**) with full time-range overlap detection so a doctor cannot have overlapping active appointments.
    - Past dates/times cannot be booked.
    - Status lifecycle: `booked` → `completed` or `cancelled` (cancelled frees the slot; completed/cancelled cannot be changed).
    - Phone validation (10–13 digits).
  - Endpoints:
    - `GET /api/appointments/` (paginated via `page` & `page_size`; filterable by `doctor`, `date`, `status`, and `search` by patient name/phone)
    - `POST /api/appointments/`
    - `GET /api/appointments/{id}/`
    - `PATCH /api/appointments/{id}/`
    - `GET /api/appointments/available-slots/?doctor=...&date=YYYY-MM-DD&interval=30`
    - `GET /api/doctors/`
  - **JWT Staff Authentication** (`djangorestframework-simplejwt`):
    - `POST /api/auth/login/` (staff-only login returning `access` & `refresh` tokens)
    - `POST /api/auth/refresh/` & `GET /api/auth/me/`
    - Booking (`POST /api/appointments/`) and updating/cancelling (`PATCH /api/appointments/{id}/`) require an authenticated staff JWT; listing & slot checks remain public.
    - Demo staff credentials in local SQLite: `staff` / `staff1234` (create your own anytime with `python manage.py createsuperuser`).
  - **API Documentation (OpenAPI 3.0 + Swagger UI)** (`drf-spectacular`):
    - Swagger UI: `http://localhost:8000/api/docs/`
    - ReDoc: `http://localhost:8000/api/redoc/`
    - OpenAPI Schema: `http://localhost:8000/api/schema/`
  - CORS configured for `http://localhost:3000`.

- **Frontend (Next.js App Router + Tailwind CSS)**
  - **Staff Login** page (`/login`) and navbar session status (`Staff: <username>` / `Logout`).
  - **Book Appointment** page (`/`): doctor cards, date picker, duration selector (`15 / 30 / 45 / 60 mins`), live available slot grid, patient details form with digits-only phone validation (`10–13` chars), and booking confirmation banner.
  - **Appointments** page (`/appointments`): paginated, searchable (by patient name or phone) and filterable table (by doctor, date, status) with `Complete` and `Cancel` actions for `booked` appointments (enabled when signed in as staff).
  - API base URL read from `NEXT_PUBLIC_API_BASE_URL` in `.env.local`.

---

## What Is Left (Bonus Items)

- **Automated Test Suite** (`django.test` / DRF `APITestCase`) covering double-booking, variable-interval overlaps, and past-date rules.
- **"Doctor's Day" View** — timeline/grid showing all booked and free slots for one doctor on a selected date.
- **Docker Compose** — single `docker compose up` to run backend and frontend together.

---

## What Can Be Done With More Time

- Switch database to **PostgreSQL** for production concurrency and add database-level exclusion/locking for concurrent slot bookings.
- Patient **SMS / Email reminders** and booking confirmation receipts.
- Configurable **doctor schedules, breaks, and holidays** instead of static clinic hours.
- **End-to-end tests** (Playwright) and GitHub Actions CI for lint, build, and API tests.
