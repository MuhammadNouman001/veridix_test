"""
Fixed doctor list and clinic rules — shared constants.
"""

DOCTORS = [
    {"id": "dr-ahmed", "name": "Dr. Ahmed Khan", "speciality": "General Physician"},
    {"id": "dr-fatima", "name": "Dr. Fatima Noor", "speciality": "Dermatologist"},
    {"id": "dr-ali", "name": "Dr. Ali Raza", "speciality": "Pediatrician"},
]

DOCTOR_IDS = [d["id"] for d in DOCTORS]

# Clinic hours
CLINIC_OPEN_HOUR = 9   # 9 AM
CLINIC_CLOSE_HOUR = 17  # 5 PM

# Working days (0 = Monday … 6 = Sunday)
WORKING_DAYS = [0, 1, 2, 3, 4, 5]  # Mon–Sat

# Slot intervals (in minutes)
SLOT_DURATION_MINUTES = 30
ALLOWED_SLOT_DURATIONS = [15, 30, 45, 60]
BASE_SLOT_GRANULARITY_MINUTES = 15
