from django.contrib import admin
from .models import Appointment


@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = (  # type: ignore[assignment]
        'id',
        'patient_name',
        'patient_phone',
        'doctor',
        'date',
        'start_time',
        'duration_minutes',
        'status',
    )
    list_filter = ('doctor', 'status', 'date')
    search_fields = ('patient_name', 'patient_phone')
    ordering = ('-date', 'start_time')
