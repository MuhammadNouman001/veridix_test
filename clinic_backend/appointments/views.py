from datetime import date, datetime, time, timedelta
from typing import Any, Dict
from django.db.models import Q
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView
from drf_spectacular.utils import OpenApiParameter, OpenApiTypes, extend_schema

from .models import Appointment
from .serializers import AppointmentSerializer, AppointmentUpdateSerializer
from .constants import (
    DOCTORS, DOCTOR_IDS,
    CLINIC_OPEN_HOUR, CLINIC_CLOSE_HOUR,
    WORKING_DAYS, SLOT_DURATION_MINUTES, ALLOWED_SLOT_DURATIONS,
)


# ────────────────────────────────────────────────────────
# Auth: Staff JWT Login & Profile
# ────────────────────────────────────────────────────────
class StaffTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        if not self.user or not self.user.is_staff:
            raise PermissionDenied("Only clinic staff accounts can log in.")
        result: Dict[str, Any] = dict(data)
        result['user'] = {
            'id': self.user.id,
            'username': self.user.username,
            'is_staff': self.user.is_staff,
        }
        return result


class StaffLoginView(TokenObtainPairView):
    serializer_class = StaffTokenObtainPairSerializer


@extend_schema(summary="Get current authenticated staff profile", responses={200: OpenApiTypes.OBJECT})
@api_view(['GET'])
@permission_classes([IsAdminUser])
def staff_me(request):
    return Response({
        'id': request.user.id,
        'username': request.user.username,
        'is_staff': request.user.is_staff,
    })


# ────────────────────────────────────────────────────────
# GET (public, paginated) / POST (staff only)  api/appointments/
# ────────────────────────────────────────────────────────
class AppointmentPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 50


class AppointmentListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAdminUser()]
        return [AllowAny()]

    @extend_schema(
        summary="List appointments (paginated, filterable, searchable)",
        parameters=[
            OpenApiParameter('doctor', OpenApiTypes.STR, description="Filter by doctor ID (dr-ahmed, dr-fatima, dr-ali)"),
            OpenApiParameter('date', OpenApiTypes.DATE, description="Filter by date (YYYY-MM-DD)"),
            OpenApiParameter('status', OpenApiTypes.STR, description="Filter by status (booked, completed, cancelled)"),
            OpenApiParameter('search', OpenApiTypes.STR, description="Search by patient name or phone"),
            OpenApiParameter('page', OpenApiTypes.INT, description="Page number"),
            OpenApiParameter('page_size', OpenApiTypes.INT, description="Results per page (max 50)"),
        ],
        responses={200: AppointmentSerializer(many=True)},
    )
    def get(self, request):
        qs = Appointment.objects.all()
        doctor = request.query_params.get('doctor')
        appt_date = request.query_params.get('date')
        appt_status = request.query_params.get('status')
        search = request.query_params.get('search', '').strip()

        if doctor:
            qs = qs.filter(doctor=doctor)
        if appt_date:
            qs = qs.filter(date=appt_date)
        if appt_status:
            qs = qs.filter(status=appt_status)
        if search:
            qs = qs.filter(
                Q(patient_name__icontains=search) | Q(patient_phone__icontains=search)
            )

        paginator = AppointmentPagination()
        page = paginator.paginate_queryset(qs, request)
        serializer = AppointmentSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    @extend_schema(
        summary="Book a new appointment (Staff JWT required)",
        request=AppointmentSerializer,
        responses={201: AppointmentSerializer},
    )
    def post(self, request):
        serializer = AppointmentSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ────────────────────────────────────────────────────────
# GET (public) / PATCH (staff only)  api/appointments/<id>/
# ────────────────────────────────────────────────────────
class AppointmentDetailView(APIView):
    def get_permissions(self):
        if self.request.method == 'PATCH':
            return [IsAdminUser()]
        return [AllowAny()]

    def _get_object(self, pk):
        try:
            return Appointment.objects.get(pk=pk)
        except Appointment.DoesNotExist:  # type: ignore[attr-defined]
            return None

    @extend_schema(
        summary="Get appointment details",
        responses={200: AppointmentSerializer},
    )
    def get(self, request, pk):
        appointment = self._get_object(pk)
        if appointment is None:
            return Response(
                {"error": "Appointment not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        serializer = AppointmentSerializer(appointment)
        return Response(serializer.data)

    @extend_schema(
        summary="Update appointment status to completed or cancelled (Staff JWT required)",
        request=AppointmentUpdateSerializer,
        responses={200: AppointmentSerializer},
    )
    def patch(self, request, pk):
        appointment = self._get_object(pk)
        if appointment is None:
            return Response(
                {"error": "Appointment not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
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
@extend_schema(
    summary="List available time slots for a doctor and date",
    parameters=[
        OpenApiParameter('doctor', OpenApiTypes.STR, required=True, description="Doctor ID (dr-ahmed, dr-fatima, dr-ali)"),
        OpenApiParameter('date', OpenApiTypes.DATE, required=True, description="Date (YYYY-MM-DD)"),
        OpenApiParameter('interval', OpenApiTypes.INT, required=False, description="Slot duration in minutes (15, 30, 45, 60). Default: 30"),
    ],
    responses={200: OpenApiTypes.OBJECT},
)
@api_view(['GET'])
@permission_classes([AllowAny])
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
@extend_schema(summary="List fixed clinic doctors", responses={200: OpenApiTypes.OBJECT})
@api_view(['GET'])
@permission_classes([AllowAny])
def doctor_list(request):
    """Return the fixed list of doctors (convenience endpoint)."""
    return Response(DOCTORS)
