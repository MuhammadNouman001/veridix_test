import BookAppointmentForm from "@/components/BookAppointmentForm";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-8 text-center sm:text-left">
        <span className="inline-flex items-center rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700 ring-1 ring-inset ring-teal-600/20">
          Online Patient Booking
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Book Your Clinic Appointment
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
          Select a specialist, choose a convenient 30-minute time slot between{" "}
          <span className="font-medium text-slate-800">9:00 AM and 5:00 PM</span>{" "}
          (Monday – Saturday), and enter your details to confirm immediately.
        </p>
      </div>

      <BookAppointmentForm />
    </div>
  );
}
