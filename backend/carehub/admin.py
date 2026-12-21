from django.contrib import admin
from .models import (
    Appointment,
    DoctorChatMessage,
    EmergencyDispatch,
    HealthPlan,
    LabBooking,
    PlanItem,
    SavedQuotation,
)

admin.site.register(Appointment)
admin.site.register(DoctorChatMessage)
admin.site.register(EmergencyDispatch)
admin.site.register(LabBooking)
admin.site.register(HealthPlan)
admin.site.register(PlanItem)
admin.site.register(SavedQuotation)
