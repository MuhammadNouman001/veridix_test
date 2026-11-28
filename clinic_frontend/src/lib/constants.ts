export interface Doctor {
  id: string;
  name: string;
  speciality: string;
  description: string;
}

export const DOCTORS: Doctor[] = [
  {
    id: "dr-ahmed",
    name: "Dr. Ahmed Khan",
    speciality: "General Physician",
    description: "Primary care, routine checkups & general wellness",
  },
  {
    id: "dr-fatima",
    name: "Dr. Fatima Noor",
    speciality: "Dermatologist",
    description: "Skin care, allergies & dermatological consultations",
  },
  {
    id: "dr-ali",
    name: "Dr. Ali Raza",
    speciality: "Pediatrician",
    description: "Child health, immunizations & pediatric care",
  },
];

export const SLOT_INTERVALS = [
  { value: 15, label: "15 mins" },
  { value: 30, label: "30 mins" },
  { value: 45, label: "45 mins" },
  { value: 60, label: "60 mins" },
] as const;

export type AppointmentStatus = "booked" | "completed" | "cancelled";

export interface Appointment {
  id: number;
  doctor: string;
  patient_name: string;
  patient_phone: string;
  date: string;
  start_time: string;
  duration_minutes: number;
  reason: string;
  status: AppointmentStatus;
  created_at: string;
}

export interface AvailableSlotsResponse {
  doctor: string;
  date: string;
  slot_duration_minutes: number;
  available_slots: string[];
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export function getDoctorById(id: string): Doctor | undefined {
  return DOCTORS.find((doc) => doc.id === id);
}

/**
 * Formats "09:30" or "09:30:00" into "09:30 AM".
 */
export function formatTimeSlot(timeStr: string): string {
  const [hourPart, minutePart] = timeStr.split(":");
  const hour = Number(hourPart);
  const minute = minutePart ?? "00";
  if (Number.isNaN(hour)) return timeStr;
  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${minute} ${period}`;
}

/**
 * Returns today's date in YYYY-MM-DD using local timezone.
 */
export function getTodayLocalDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Returns true if YYYY-MM-DD falls on Sunday.
 */
export function isSunday(dateStr: string): boolean {
  if (!dateStr) return false;
  const [year, month, day] = dateStr.split("-").map(Number);
  const d = new Date(year, month - 1, day);
  return d.getDay() === 0;
}
