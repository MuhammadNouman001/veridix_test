import re
from datetime import date, datetime, time, timedelta
from rest_framework import serializers
from .models import Appointment
from .constants import (
    DOCTOR_IDS,
    CLINIC_OPEN_HOUR,
    CLINIC_CLOSE_HOUR,
    WORKING_DAYS,
    SLOT_DURATION_MINUTES,
    ALLOWED_SLOT_DURATIONS,
    BASE_SLOT_GRANULARITY_MINUTES,
)


class AppointmentSerializer(serializers.ModelSerializer):
    duration_minutes = serializers.IntegerField(
        default=SLOT_DURATION_MINUTES,
        required=False,
    )

    class Meta:
        model = Appointment
        fields = '__all__'
        read_only_fields = ['id', 'created_at']

    # ── field-level validations ──────────────────────────────

    def validate_doctor(self, value):
        if value not in DOCTOR_IDS:
            raise serializers.ValidationError(
                f"Invalid doctor. Choose from: {', '.join(DOCTOR_IDS)}"
            )
        return value

    def validate_patient_phone(self, value):
        digits = re.sub(r'\D', '', value)
        if not (10 <= len(digits) <= 13):
            raise serializers.ValidationError(
                "Phone number must contain 10 to 13 digits."
            )
        return value

    def validate_date(self, value):
        if value < date.today():
            raise serializers.ValidationError("Cannot book an appointment in the past.")
        if value.weekday() not in WORKING_DAYS:
            raise serializers.ValidationError(
                "The clinic is closed on Sundays. Please choose Mon–Sat."
            )
        return value

    def validate_start_time(self, value):
        if value.hour < CLINIC_OPEN_HOUR or value.hour >= CLINIC_CLOSE_HOUR:
            raise serializers.ValidationError(
                f"Appointments are available between {CLINIC_OPEN_HOUR}:00 and {CLINIC_CLOSE_HOUR}:00."
            )
        if value.minute % BASE_SLOT_GRANULARITY_MINUTES != 0 or value.second != 0:
            raise serializers.ValidationError(
                f"Start time must align to {BASE_SLOT_GRANULARITY_MINUTES}-minute intervals (e.g. 09:00, 09:15, 09:30)."
            )
        return value

    def validate_duration_minutes(self, value):
        if value not in ALLOWED_SLOT_DURATIONS:
            allowed_str = ', '.join(str(d) for d in ALLOWED_SLOT_DURATIONS)
            raise serializers.ValidationError(
                f"Duration must be one of: {allowed_str} minutes."
            )
        return value

    # ── cross-field / object-level validation ────────────────

    def validate(self, attrs):
        doctor = attrs.get('doctor')
        appt_date = attrs.get('date')
        start_time = attrs.get('start_time')
        duration = attrs.get('duration_minutes', SLOT_DURATION_MINUTES)

        if doctor and appt_date and start_time:
            now = datetime.now()
            appt_start = datetime.combine(appt_date, start_time)
            appt_end = appt_start + timedelta(minutes=duration)
            clinic_close = datetime.combine(appt_date, time(CLINIC_CLOSE_HOUR, 0))

            if appt_start <= now:
                raise serializers.ValidationError(
                    {"start_time": "Cannot book an appointment in the past."}
                )

            if appt_end > clinic_close:
                raise serializers.ValidationError(
                    {
                        "start_time": (
                            f"A {duration}-minute appointment starting at "
                            f"{start_time.strftime('%H:%M')} extends past clinic closing ({CLINIC_CLOSE_HOUR}:00)."
                        )
                    }
                )

            # Interval overlap check against active (BOOKED) appointments
            existing = Appointment.objects.filter(
                doctor=doctor,
                date=appt_date,
                status=Appointment.Status.BOOKED,
            )
            if self.instance:
                existing = existing.exclude(pk=self.instance.pk)

            for appt in existing:
                ex_start = datetime.combine(appt_date, appt.start_time)
                ex_end = ex_start + timedelta(minutes=appt.duration_minutes)
                if appt_start < ex_end and ex_start < appt_end:
                    raise serializers.ValidationError(
                        {"start_time": "This time slot overlaps with an existing appointment for the selected doctor."}
                    )

        return attrs


class AppointmentUpdateSerializer(serializers.ModelSerializer):
    """Only allows updating the status field."""

    class Meta:
        model = Appointment
        fields = ['status']

    def validate_status(self, value):
        allowed = [Appointment.Status.COMPLETED, Appointment.Status.CANCELLED]
        if value not in [s.value for s in allowed]:
            raise serializers.ValidationError(
                "Status can only be updated to 'completed' or 'cancelled'."
            )
        return value

    def validate(self, attrs):
        if self.instance and self.instance.status != Appointment.Status.BOOKED:
            raise serializers.ValidationError(
                {"status": "Only booked appointments can be updated."}
            )
        return attrs
