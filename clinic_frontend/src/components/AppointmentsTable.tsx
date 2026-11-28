"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Appointment,
  AppointmentStatus,
  DOCTORS,
  formatTimeSlot,
  getDoctorById,
} from "@/lib/constants";
import {
  ApiError,
  getAppointments,
  updateAppointmentStatus,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";

const STATUS_BADGE: Record<
  AppointmentStatus,
  { label: string; classes: string }
> = {
  booked: {
    label: "Booked",
    classes: "bg-sky-50 text-sky-700 border-sky-200",
  },
  completed: {
    label: "Completed",
    classes: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  cancelled: {
    label: "Cancelled",
    classes: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

const PAGE_SIZE = 10;

export default function AppointmentsTable() {
  const auth = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [hasNext, setHasNext] = useState<boolean>(false);
  const [hasPrev, setHasPrev] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [actionMessage, setActionMessage] = useState<string>("");
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  // Filters & search
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [doctorFilter, setDoctorFilter] = useState<string>("");
  const [dateFilter, setDateFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [refreshTick, setRefreshTick] = useState<number>(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    let cancelled = false;

    async function fetchList() {
      try {
        const data = await getAppointments({
          doctor: doctorFilter || undefined,
          date: dateFilter || undefined,
          status: statusFilter || undefined,
          search: debouncedSearch || undefined,
          page,
          page_size: PAGE_SIZE,
        });
        if (!cancelled) {
          setAppointments(data.results);
          setTotalCount(data.count);
          setHasNext(Boolean(data.next));
          setHasPrev(Boolean(data.previous));
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Failed to load appointments."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetchList();
    return () => {
      cancelled = true;
    };
  }, [doctorFilter, dateFilter, statusFilter, debouncedSearch, page, refreshTick]);

  function handleRefresh() {
    setLoading(true);
    setError("");
    setRefreshTick((t) => t + 1);
  }

  async function handleStatusChange(
    id: number,
    newStatus: "completed" | "cancelled"
  ) {
    setUpdatingId(id);
    setError("");
    setActionMessage("");
    try {
      const updated = await updateAppointmentStatus(id, newStatus);
      setAppointments((prev) =>
        prev.map((item) => (item.id === id ? updated : item))
      );
      setActionMessage(
        newStatus === "cancelled"
          ? `Appointment #${id} cancelled — time slot is now available again.`
          : `Appointment #${id} marked as completed.`
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not update appointment status."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  function clearFilters() {
    setLoading(true);
    setPage(1);
    setSearchQuery("");
    setDebouncedSearch("");
    setDoctorFilter("");
    setDateFilter("");
    setStatusFilter("");
  }

  const hasFilters = Boolean(
    searchQuery || doctorFilter || dateFilter || statusFilter
  );
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const startItem = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(totalCount, page * PAGE_SIZE);

  return (
    <div className="space-y-5">
      {/* Filters & Search Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 sm:items-end">
          <div>
            <label
              htmlFor="search-patient"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Search Patient
            </label>
            <input
              id="search-patient"
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setLoading(true);
                setPage(1);
                setSearchQuery(e.target.value);
              }}
              placeholder="Name or phone..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="filter-doctor"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Doctor
            </label>
            <select
              id="filter-doctor"
              value={doctorFilter}
              onChange={(e) => {
                setLoading(true);
                setPage(1);
                setDoctorFilter(e.target.value);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              <option value="">All Doctors</option>
              {DOCTORS.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name} ({doc.speciality})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-date"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Date
            </label>
            <input
              id="filter-date"
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setLoading(true);
                setPage(1);
                setDateFilter(e.target.value);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="filter-status"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Status
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => {
                setLoading(true);
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              <option value="">All Statuses</option>
              <option value="booked">Booked</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={handleRefresh}
              className="w-full rounded-xl bg-slate-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
            >
              Refresh
            </button>
          </div>
        </div>
      </div>

      {actionMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {actionMessage}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading appointments...
          </div>
        ) : appointments.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              No appointments found{hasFilters ? " matching these filters" : ""}.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {hasFilters
                ? "Try clearing your filters or book a new visit."
                : "Be the first to schedule a visit with one of our doctors."}
            </p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-700"
            >
              Book an Appointment
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Patient</th>
                  <th className="px-4 py-3.5">Doctor</th>
                  <th className="px-4 py-3.5">Date & Time</th>
                  <th className="px-4 py-3.5">Reason</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.map((appt) => {
                  const doc = getDoctorById(appt.doctor);
                  const badge = STATUS_BADGE[appt.status];
                  const isBooked = appt.status === "booked";
                  const isBusy = updatingId === appt.id;

                  return (
                    <tr
                      key={appt.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div className="font-medium text-slate-900">
                          {appt.patient_name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {appt.patient_phone}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div className="font-medium text-slate-900">
                          {doc?.name ?? appt.doctor}
                        </div>
                        {doc && (
                          <div className="text-xs text-slate-500">
                            {doc.speciality}
                          </div>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div className="font-medium text-slate-900">
                          {appt.date}
                        </div>
                        <div className="text-xs text-teal-700 font-medium">
                          {formatTimeSlot(appt.start_time)} ·{" "}
                          {appt.duration_minutes ?? 30} min
                        </div>
                      </td>

                      <td className="max-w-xs px-4 py-3.5 text-slate-600">
                        <span className="line-clamp-2">
                          {appt.reason || (
                            <span className="text-slate-400">—</span>
                          )}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        {isBooked ? (
                          auth ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleStatusChange(appt.id, "completed")
                                }
                                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                              >
                                {isBusy ? "..." : "Complete"}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleStatusChange(appt.id, "cancelled")
                                }
                                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                              >
                                {isBusy ? "..." : "Cancel"}
                              </button>
                            </div>
                          ) : (
                            <Link
                              href="/login"
                              className="text-xs font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800"
                            >
                              Staff login required
                            </Link>
                          )
                        ) : (
                          <span className="text-xs text-slate-400">
                            Finalized
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && totalCount > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-600 sm:flex-row">
            <span>
              Showing <span className="font-semibold text-slate-900">{startItem}</span>–
              <span className="font-semibold text-slate-900">{endItem}</span> of{" "}
              <span className="font-semibold text-slate-900">{totalCount}</span>{" "}
              appointments
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!hasPrev || loading}
                onClick={() => {
                  setLoading(true);
                  setPage((p) => Math.max(1, p - 1));
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <span className="px-2 font-medium text-slate-700">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={!hasNext || loading}
                onClick={() => {
                  setLoading(true);
                  setPage((p) => p + 1);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
