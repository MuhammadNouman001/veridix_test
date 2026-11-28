from datetime import date, datetime, time, timedelta
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import Appointment
from .serializers import AppointmentSerializer, AppointmentUpdateSerializer
from .constants import (
    DOCTORS, DOCTOR_IDS,
    CLINIC_OPEN_HOUR, CLINIC_CLOSE_HOUR,
    WORKING_DAYS, SLOT_DURATION_MINUTES,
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
# GET  api/appointments/available-slots/?doctor=...&date=YYYY-MM-DD
# ────────────────────────────────────────────────────────
@api_view(['GET'])
def available_slots(request):
    doctor = request.query_params.get('doctor')
    slot_date_str = request.query_params.get('date')

    if not doctor or not slot_date_str:
        return Response(
            {"error": "Both 'doctor' and 'date' query parameters are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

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

    # Build all possible slots for the day
    all_slots = []
    current = datetime.combine(slot_date, time(CLINIC_OPEN_HOUR, 0))
    end = datetime.combine(slot_date, time(CLINIC_CLOSE_HOUR, 0))
    while current < end:
        all_slots.append(current.time())
        current += timedelta(minutes=SLOT_DURATION_MINUTES)

    # Remove already-booked (active) slots
    booked_times = set(
        Appointment.objects.filter(
            doctor=doctor,
            date=slot_date,
            status=Appointment.Status.BOOKED,
        ).values_list('start_time', flat=True)
    )

    # For today, also filter out past slots
    now = datetime.now()
    available = []
    for slot in all_slots:
        if slot in booked_times:
            continue
        if slot_date == date.today() and datetime.combine(slot_date, slot) <= now:
            continue
        available.append(slot.strftime('%H:%M'))

    return Response({
        "doctor": doctor,
        "date": slot_date_str,
        "slot_duration_minutes": SLOT_DURATION_MINUTES,
        "available_slots": available,
    })


# ────────────────────────────────────────────────────────
# GET  api/doctors/
# ────────────────────────────────────────────────────────
@api_view(['GET'])
def doctor_list(request):
    """Return the fixed list of doctors (convenience endpoint)."""
    return Response(DOCTORS)
