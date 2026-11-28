import re
from datetime import date, datetime, timedelta
from rest_framework import serializers
from .models import Appointment
from .constants import (
    DOCTOR_IDS, CLINIC_OPEN_HOUR, CLINIC_CLOSE_HOUR,
    WORKING_DAYS, SLOT_DURATION_MINUTES,
)


class AppointmentSerializer(serializers.ModelSerializer):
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
        if value.minute % SLOT_DURATION_MINUTES != 0:
            raise serializers.ValidationError(
                f"Start time must align to {SLOT_DURATION_MINUTES}-minute slots (e.g. 09:00, 09:30)."
            )
        return value

    # ── cross-field / object-level validation ────────────────

    def validate(self, attrs):
        doctor = attrs.get('doctor')
        appt_date = attrs.get('date')
        start_time = attrs.get('start_time')

        if doctor and appt_date and start_time:
            # Past datetime check
            now = datetime.now()
            appt_dt = datetime.combine(appt_date, start_time)
            if appt_dt <= now:
                raise serializers.ValidationError(
                    {"start_time": "Cannot book an appointment in the past."}
                )

            # Slot conflict check — exclude cancelled appointments (freed slots)
            conflict = Appointment.objects.filter(
                doctor=doctor,
                date=appt_date,
                start_time=start_time,
                status=Appointment.Status.BOOKED,
            )
            # When updating, exclude self
            if self.instance:
                conflict = conflict.exclude(pk=self.instance.pk)
            if conflict.exists():
                raise serializers.ValidationError(
                    {"start_time": "This slot is already booked for the selected doctor."}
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
