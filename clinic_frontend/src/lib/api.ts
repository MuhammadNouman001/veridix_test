import {
  Appointment,
  AppointmentStatus,
  AvailableSlotsResponse,
  PaginatedResponse,
} from "./constants";
import { AuthSession, clearAuthSession, getAccessToken } from "./auth";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  details: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

function extractErrorMessage(data: unknown, fallback: string): string {
  if (!data || typeof data !== "object") return fallback;
  const obj = data as Record<string, unknown>;

  if (typeof obj.error === "string") return obj.error;
  if (typeof obj.detail === "string") return obj.detail;

  const messages: string[] = [];
  for (const [field, val] of Object.entries(obj)) {
    const label =
      field === "non_field_errors" ? "" : `${field.replace(/_/g, " ")}: `;
    if (Array.isArray(val)) {
      messages.push(`${label}${val.join(", ")}`);
    } else if (typeof val === "string") {
      messages.push(`${label}${val}`);
    }
  }
  return messages.length > 0 ? messages.join(" | ") : fallback;
}

async function request<T>(
  path: string,
  options?: RequestInit & { requireAuth?: boolean }
): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  const token = options?.requireAuth ? getAccessToken() : null;

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options?.headers,
      },
    });
  } catch {
    throw new ApiError(
      "Unable to reach the clinic server. Please ensure the backend is running.",
      0
    );
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON response
  }

  if (!response.ok) {
    if (response.status === 401 && options?.requireAuth) {
      clearAuthSession();
      throw new ApiError(
        "Your staff session expired or is missing. Please log in to continue.",
        401,
        data
      );
    }
    const msg = extractErrorMessage(
      data,
      `Request failed with status ${response.status}`
    );
    throw new ApiError(msg, response.status, data);
  }

  return data as T;
}

export async function loginStaff(
  username: string,
  password: string
): Promise<AuthSession> {
  return request<AuthSession>("/api/auth/login/", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export interface AppointmentFilters {
  doctor?: string;
  date?: string;
  status?: string;
  search?: string;
  page?: number;
  page_size?: number;
}

export async function getAppointments(
  filters: AppointmentFilters = {}
): Promise<PaginatedResponse<Appointment>> {
  const params = new URLSearchParams();
  if (filters.doctor) params.set("doctor", filters.doctor);
  if (filters.date) params.set("date", filters.date);
  if (filters.status) params.set("status", filters.status);
  if (filters.search) params.set("search", filters.search);
  if (filters.page) params.set("page", String(filters.page));
  if (filters.page_size) params.set("page_size", String(filters.page_size));

  const query = params.toString();
  return request<PaginatedResponse<Appointment>>(
    `/api/appointments/${query ? `?${query}` : ""}`,
    { cache: "no-store" }
  );
}

export async function getAvailableSlots(
  doctor: string,
  date: string,
  interval: number = 30
): Promise<AvailableSlotsResponse> {
  const params = new URLSearchParams({
    doctor,
    date,
    interval: String(interval),
  });
  return request<AvailableSlotsResponse>(
    `/api/appointments/available-slots/?${params.toString()}`,
    { cache: "no-store" }
  );
}

export interface CreateAppointmentPayload {
  doctor: string;
  patient_name: string;
  patient_phone: string;
  date: string;
  start_time: string;
  duration_minutes?: number;
  reason?: string;
}

export async function createAppointment(
  payload: CreateAppointmentPayload
): Promise<Appointment> {
  return request<Appointment>("/api/appointments/", {
    method: "POST",
    body: JSON.stringify(payload),
    requireAuth: true,
  });
}

export async function updateAppointmentStatus(
  id: number,
  status: Exclude<AppointmentStatus, "booked">
): Promise<Appointment> {
  return request<Appointment>(`/api/appointments/${id}/`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
    requireAuth: true,
  });
}
