from datetime import date, datetime, time, timedelta
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import Appointment
from .serializers import AppointmentSerializer, AppointmentUpdateSerializer
from .constants import (
    DOCTORS, DOCTOR_IDS,
    CLINIC_OPEN_HOUR, CLINIC_CLOSE_HOUR,
    WORKING_DAYS, SLOT_DURATION_MINUTES, ALLOWED_SLOT_DURATIONS,
)


# ────────────────────────────────────────────────────────
# GET / POST  api/appointments/
# ────────────────────────────────────────────────────────
@api_view(['GET', 'POST'])
def appointment_list_create(request):
    if request.method == 'GET':
        qs = Appointment.objects.all()
        doctor = request.query_params.get('doctor')
        appt_date = request.query_params.get('date')
        appt_status = request.query_params.get('status')

        if doctor:
            qs = qs.filter(doctor=doctor)
        if appt_date:
            qs = qs.filter(date=appt_date)
        if appt_status:
            qs = qs.filter(status=appt_status)

        serializer = AppointmentSerializer(qs, many=True)
        return Response(serializer.data)

    # POST
    serializer = AppointmentSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ────────────────────────────────────────────────────────
# GET / PATCH  api/appointments/<id>/
# ────────────────────────────────────────────────────────
@api_view(['GET', 'PATCH'])
def appointment_detail(request, pk):
    try:
        appointment = Appointment.objects.get(pk=pk)
    except Appointment.DoesNotExist:  # type: ignore[attr-defined]
        return Response(
            {"error": "Appointment not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    if request.method == 'GET':
        serializer = AppointmentSerializer(appointment)
        return Response(serializer.data)

    # PATCH — only status updates allowed
    serializer = AppointmentUpdateSerializer(
        appointment, data=request.data, partial=True
    )
    if serializer.is_valid():
        serializer.save()
        return Response(AppointmentSerializer(appointment).data)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ────────────────────────────────────────────────────────
# GET  api/appointments/available-slots/?doctor=...&date=YYYY-MM-DD&interval=30
# ────────────────────────────────────────────────────────
@api_view(['GET'])
def available_slots(request):
    doctor = request.query_params.get('doctor')
    slot_date_str = request.query_params.get('date')
    interval_str = request.query_params.get('interval')

    if not doctor or not slot_date_str:
        return Response(
            {"error": "Both 'doctor' and 'date' query parameters are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if interval_str is not None:
        try:
            interval = int(interval_str)
        except ValueError:
            return Response(
                {"error": "Interval must be a valid integer (15, 30, 45, or 60)."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if interval not in ALLOWED_SLOT_DURATIONS:
            allowed_str = ', '.join(str(d) for d in ALLOWED_SLOT_DURATIONS)
            return Response(
                {"error": f"Invalid interval. Choose from: {allowed_str} minutes."},
                status=status.HTTP_400_BAD_REQUEST,
            )
    else:
        interval = SLOT_DURATION_MINUTES

    if doctor not in DOCTOR_IDS:
        return Response(
            {"error": f"Invalid doctor. Choose from: {', '.join(DOCTOR_IDS)}"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        slot_date = date.fromisoformat(slot_date_str)
    except ValueError:
        return Response(
            {"error": "Invalid date format. Use YYYY-MM-DD."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if slot_date < date.today():
        return Response(
            {"error": "Cannot check slots for a past date."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if slot_date.weekday() not in WORKING_DAYS:
        return Response(
            {"error": "The clinic is closed on Sundays."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Fetch active appointments with their durations for overlap checks
    active_appointments = Appointment.objects.filter(
        doctor=doctor,
        date=slot_date,
        status=Appointment.Status.BOOKED,
    ).values_list('start_time', 'duration_minutes')

    booked_ranges = [
        (
            datetime.combine(slot_date, st),
            datetime.combine(slot_date, st) + timedelta(minutes=dur),
        )
        for st, dur in active_appointments
    ]

    # Build candidate slots stepping by `interval` minutes within 9 AM – 5 PM
    now = datetime.now()
    current = datetime.combine(slot_date, time(CLINIC_OPEN_HOUR, 0))
    clinic_close = datetime.combine(slot_date, time(CLINIC_CLOSE_HOUR, 0))
    available = []

    while current + timedelta(minutes=interval) <= clinic_close:
        slot_end = current + timedelta(minutes=interval)

        # Skip past slots for today
        if slot_date == date.today() and current <= now:
            current += timedelta(minutes=interval)
            continue

        # Skip if [current, slot_end) overlaps any active appointment
        overlaps = any(
            current < ex_end and ex_start < slot_end
            for ex_start, ex_end in booked_ranges
        )
        if not overlaps:
            available.append(current.strftime('%H:%M'))

        current += timedelta(minutes=interval)

    return Response({
        "doctor": doctor,
        "date": slot_date_str,
        "slot_duration_minutes": interval,
        "available_slots": available,
    })


# ────────────────────────────────────────────────────────
# GET  api/doctors/
# ────────────────────────────────────────────────────────
@api_view(['GET'])
def doctor_list(request):
    """Return the fixed list of doctors (convenience endpoint)."""
    return Response(DOCTORS)
