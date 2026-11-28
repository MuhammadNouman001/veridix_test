from django.db import models
from .constants import DOCTOR_IDS, SLOT_DURATION_MINUTES


class Appointment(models.Model):
    class Status(models.TextChoices):
        BOOKED = 'booked', 'Booked'
        COMPLETED = 'completed', 'Completed'
        CANCELLED = 'cancelled', 'Cancelled'

    objects = models.Manager()

    doctor = models.CharField(max_length=20, choices=[(d, d) for d in DOCTOR_IDS])
    patient_name = models.CharField(max_length=120)
    patient_phone = models.CharField(max_length=15)
    date = models.DateField()
    start_time = models.TimeField()
    duration_minutes = models.PositiveIntegerField(default=SLOT_DURATION_MINUTES)
    reason = models.TextField(blank=True, default='')
    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        default=Status.BOOKED,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['date', 'start_time']

    def __str__(self):
        return f"{self.doctor} | {self.patient_name} | {self.date} {self.start_time}"
