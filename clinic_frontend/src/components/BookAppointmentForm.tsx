"use client";

import { useEffect, useState, useSyncExternalStore, FormEvent } from "react";
import Link from "next/link";
import {
  DOCTORS,
  SLOT_INTERVALS,
  Appointment,
  formatTimeSlot,
  getDoctorById,
  getTodayLocalDate,
  isSunday,
} from "@/lib/constants";
import {
  ApiError,
  createAppointment,
  getAvailableSlots,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";

const emptySubscribe = () => () => {};
const getServerToday = () => "";

function getDefaultBookingDate(today: string): string {
  if (!today) return "";
  if (!isSunday(today)) return today;
  const [y, m, d] = today.split("-").map(Number);
  const nextDay = new Date(y, m - 1, d + 1);
  return `${nextDay.getFullYear()}-${String(nextDay.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(nextDay.getDate()).padStart(2, "0")}`;
}

export default function BookAppointmentForm() {
  const auth = useAuth();
  const todayDate = useSyncExternalStore(
    emptySubscribe,
    getTodayLocalDate,
    getServerToday
  );

  const [doctor, setDoctor] = useState<string>(DOCTORS[0].id);
  const [customDate, setCustomDate] = useState<string>("");
  const date = customDate || getDefaultBookingDate(todayDate);
  const [interval, setInterval] = useState<number>(30);

  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string>("");
  const [slotsLoading, setSlotsLoading] = useState<boolean>(false);
  const [slotsFetchError, setSlotsFetchError] = useState<string>("");

  const [patientName, setPatientName] = useState<string>("");
  const [patientPhone, setPatientPhone] = useState<string>("");
  const [reason, setReason] = useState<string>("");

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>("");
  const [phoneError, setPhoneError] = useState<string>("");
  const [bookedAppointment, setBookedAppointment] =
    useState<Appointment | null>(null);

  // Derived client-side date validation
  const dateRuleError = !date
    ? ""
    : todayDate && date < todayDate
    ? "Please select today or an upcoming date."
    : isSunday(date)
    ? "Our clinic is closed on Sundays. Please choose Monday through Saturday."
    : "";

  const slotsError = dateRuleError || slotsFetchError;

  // Fetch available slots whenever doctor or valid date changes
  useEffect(() => {
    if (!doctor || !date || dateRuleError) {
      return;
    }

    let cancelled = false;

    async function loadSlots() {
      setSlotsLoading(true);
      try {
        const res = await getAvailableSlots(doctor, date, interval);
        if (!cancelled) {
          setAvailableSlots(res.available_slots);
          setSlotsFetchError("");
        }
      } catch (err) {
        if (!cancelled) {
          setAvailableSlots([]);
          setSlotsFetchError(
            err instanceof ApiError
              ? err.message
              : "Could not load available time slots."
          );
        }
      } finally {
        if (!cancelled) setSlotsLoading(false);
      }
    }

    void loadSlots();
    return () => {
      cancelled = true;
    };
  }, [doctor, date, interval, dateRuleError]);

  function handlePhoneChange(value: string) {
    // Allow digits only so patients get clear immediate feedback
    const digitsOnly = value.replace(/\D/g, "").slice(0, 13);
    setPatientPhone(digitsOnly);
    if (digitsOnly.length > 0 && digitsOnly.length < 10) {
      setPhoneError("Phone number must be 10 to 13 digits.");
    } else {
      setPhoneError("");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");

    if (!doctor) {
      setFormError("Please select a doctor.");
      return;
    }
    if (!date) {
      setFormError("Please select an appointment date.");
      return;
    }
    if (isSunday(date)) {
      setFormError("The clinic is closed on Sundays. Please choose Mon–Sat.");
      return;
    }
    if (!selectedSlot) {
      setFormError("Please pick an available time slot.");
      return;
    }
    if (!patientName.trim()) {
      setFormError("Please enter the patient's full name.");
      return;
    }
    if (!/^\d{10,13}$/.test(patientPhone)) {
      setPhoneError("Phone number must be digits only and 10 to 13 characters.");
      setFormError("Please enter a valid phone number (10–13 digits).");
      return;
    }

    setSubmitting(true);
    try {
      const created = await createAppointment({
        doctor,
        patient_name: patientName.trim(),
        patient_phone: patientPhone,
        date,
        start_time: selectedSlot,
        duration_minutes: interval,
        reason: reason.trim(),
      });
      setBookedAppointment(created);
      // Reset patient fields & refresh available slots
      setPatientName("");
      setPatientPhone("");
      setReason("");
      setSelectedSlot("");
      const refreshed = await getAvailableSlots(doctor, date, interval);
      setAvailableSlots(refreshed.available_slots);
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : "Something went wrong while booking your appointment."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const bookedDoc = bookedAppointment
    ? getDoctorById(bookedAppointment.doctor)
    : undefined;

  return (
    <div className="space-y-6">
      {bookedAppointment && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-semibold text-emerald-900">
                  Appointment Confirmed! (#{bookedAppointment.id})
                </h3>
                <p className="mt-1 text-sm text-emerald-800">
                  Booked for{" "}
                  <span className="font-semibold">
                    {bookedAppointment.patient_name}
                  </span>{" "}
                  with{" "}
                  <span className="font-semibold">
                    {bookedDoc?.name ?? bookedAppointment.doctor}
                  </span>{" "}
                  on{" "}
                  <span className="font-semibold">
                    {bookedAppointment.date}
                  </span>{" "}
                  at{" "}
                  <span className="font-semibold">
                    {formatTimeSlot(bookedAppointment.start_time)}
                  </span>
                  .
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/appointments"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-800"
              >
                View Appointments
              </Link>
              <button
                type="button"
                onClick={() => setBookedAppointment(null)}
                className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm font-medium text-emerald-800 transition hover:bg-emerald-100"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 space-y-8"
      >
        {/* Step 1: Doctor Selection */}
        <section>
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
              1
            </span>
            <h2 className="text-lg font-semibold text-slate-900">
              Choose a Doctor
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {DOCTORS.map((doc) => {
              const isSelected = doctor === doc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => {
                    setDoctor(doc.id);
                    setSelectedSlot("");
                    setSlotsFetchError("");
                  }}
                  className={`flex flex-col items-start rounded-xl border p-4 text-left transition-all ${
                    isSelected
                      ? "border-teal-600 bg-teal-50/70 ring-2 ring-teal-600/20"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      isSelected
                        ? "bg-teal-600 text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {doc.speciality}
                  </span>
                  <span className="mt-2.5 text-base font-semibold text-slate-900">
                    {doc.name}
                  </span>
                  <span className="mt-1 text-xs leading-relaxed text-slate-500">
                    {doc.description}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2: Date & Time Slot */}
        <section>
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
              2
            </span>
            <h2 className="text-lg font-semibold text-slate-900">
              Pick Date & Time Slot
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-[240px_1fr]">
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="appointment-date"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Preferred Date
                </label>
                <input
                  id="appointment-date"
                  type="date"
                  min={todayDate || undefined}
                  value={date}
                  onChange={(e) => {
                    setCustomDate(e.target.value);
                    setSelectedSlot("");
                    setSlotsFetchError("");
                  }}
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Open Mon – Sat · 9:00 AM – 5:00 PM
                </p>
              </div>

              <div>
                <label
                  htmlFor="slot-interval"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Appointment Duration
                </label>
                <select
                  id="slot-interval"
                  value={interval}
                  onChange={(e) => {
                    setInterval(Number(e.target.value));
                    setSelectedSlot("");
                    setSlotsFetchError("");
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                >
                  {SLOT_INTERVALS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">
                  Available Time Slots
                </span>
                {selectedSlot && (
                  <span className="text-xs font-medium text-teal-700">
                    Selected: {formatTimeSlot(selectedSlot)}
                  </span>
                )}
              </div>

              {slotsLoading ? (
                <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500">
                  Checking doctor&apos;s availability...
                </div>
              ) : slotsError ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  {slotsError}
                </div>
              ) : availableSlots.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  No available slots for this doctor on the selected date.
                  Please try another day or doctor.
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                  {availableSlots.map((slot) => {
                    const isPicked = selectedSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        className={`rounded-lg border px-2.5 py-2 text-center text-xs font-semibold transition sm:text-sm ${
                          isPicked
                            ? "border-teal-600 bg-teal-600 text-white shadow-sm"
                            : "border-slate-200 bg-white text-slate-700 hover:border-teal-500 hover:bg-teal-50 hover:text-teal-800"
                        }`}
                      >
                        {formatTimeSlot(slot)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Step 3: Patient Details */}
        <section>
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
              3
            </span>
            <h2 className="text-lg font-semibold text-slate-900">
              Patient Details
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="patient-name"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Patient Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="patient-name"
                type="text"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="e.g. Ayesha Siddiqui"
                required
                maxLength={120}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="patient-phone"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Phone Number <span className="text-rose-500">*</span>
              </label>
              <input
                id="patient-phone"
                type="tel"
                inputMode="numeric"
                value={patientPhone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                placeholder="e.g. 03001234567"
                required
                minLength={10}
                maxLength={13}
                className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  phoneError
                    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                    : "border-slate-300 focus:border-teal-600 focus:ring-teal-600/20"
                }`}
              />
              {phoneError ? (
                <p className="mt-1 text-xs text-rose-600">{phoneError}</p>
              ) : (
                <p className="mt-1 text-xs text-slate-500">
                  Digits only, 10 to 13 characters ({patientPhone.length}/13)
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="visit-reason"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Reason for Visit{" "}
                <span className="font-normal text-slate-400">(Optional)</span>
              </label>
              <textarea
                id="visit-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Briefly describe your symptoms or reason for visiting..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>
        </section>

        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {formError}
          </div>
        )}

        {!auth && (
          <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Staff authentication is required to submit a booking.
            </span>
            <Link
              href="/login"
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              Staff Login
            </Link>
          </div>
        )}

        <div className="flex flex-col items-stretch justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-500">
            Need to check or cancel an existing visit?{" "}
            <Link
              href="/appointments"
              className="font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800"
            >
              Go to Appointments
            </Link>
          </p>
          <button
            type="submit"
            disabled={!auth || submitting || !selectedSlot || Boolean(slotsError)}
            className="inline-flex items-center justify-center rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
          >
            {submitting ? "Booking Appointment..." : "Confirm & Book Appointment"}
          </button>
        </div>
      </form>
    </div>
  );
}
