from django.urls import path
from . import views

urlpatterns = [
    path('appointments/', views.appointment_list_create, name='appointment-list-create'),
    path('appointments/<int:pk>/', views.appointment_detail, name='appointment-detail'),
    path('appointments/available-slots/', views.available_slots, name='available-slots'),
    path('doctors/', views.doctor_list, name='doctor-list'),
]
