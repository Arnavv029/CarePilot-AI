from django.urls import path
from .views import (
    AppointmentCreateOrderView,
    AppointmentDetailView,
    AppointmentListCreateView,
    AppointmentVerifyPaymentView,
    DashboardSummaryView,
    DoctorChatView,
    EmergencyDispatchDetailView,
    EmergencyDispatchListCreateView,
    GenerateTreatmentBudgetView,
    HealthPlanDetailView,
    HealthPlanListCreateView,
    LabBookingAdvanceStatusView,
    LabBookingCreateOrderView,
    LabBookingListCreateView,
    LabBookingVerifyPaymentView,
    PlanItemCreateView,
    PlanItemDetailView,
    SavedQuotationListCreateView,
    UnifiedRemindersView,
)

urlpatterns = [
    path("dashboard-summary/", DashboardSummaryView.as_view(), name="carehub-dashboard"),
    path("appointments/", AppointmentListCreateView.as_view(), name="carehub-appointments"),
    path(
        "appointments/create-order/",
        AppointmentCreateOrderView.as_view(),
        name="carehub-appointment-create-order",
    ),
    path(
        "appointments/<uuid:appointment_id>/verify-payment/",
        AppointmentVerifyPaymentView.as_view(),
        name="carehub-appointment-verify-payment",
    ),
    path(
        "appointments/<uuid:appointment_id>/",
        AppointmentDetailView.as_view(),
        name="carehub-appointment-detail",
    ),
    path("doctor-chat/<int:doctor_id>/", DoctorChatView.as_view(), name="carehub-doctor-chat"),
    path("lab-bookings/", LabBookingListCreateView.as_view(), name="carehub-lab-bookings"),
    path(
        "lab-bookings/create-order/",
        LabBookingCreateOrderView.as_view(),
        name="carehub-lab-create-order",
    ),
    path(
        "lab-bookings/<uuid:booking_id>/verify-payment/",
        LabBookingVerifyPaymentView.as_view(),
        name="carehub-lab-verify-payment",
    ),
    path(
        "lab-bookings/<uuid:booking_id>/advance-status/",
        LabBookingAdvanceStatusView.as_view(),
        name="carehub-lab-advance",
    ),
    path("health-plans/", HealthPlanListCreateView.as_view(), name="carehub-health-plans"),
    path(
        "health-plans/generate-budget/",
        GenerateTreatmentBudgetView.as_view(),
        name="carehub-health-plan-generate-budget",
    ),
    path(
        "health-plans/<uuid:plan_id>/",
        HealthPlanDetailView.as_view(),
        name="carehub-health-plan-detail",
    ),
    path(
        "reminders/",
        UnifiedRemindersView.as_view(),
        name="carehub-reminders",
    ),
    path(
        "health-plans/<uuid:plan_id>/items/",
        PlanItemCreateView.as_view(),
        name="carehub-plan-item-create",
    ),
    path(
        "plan-items/<uuid:item_id>/",
        PlanItemDetailView.as_view(),
        name="carehub-plan-item-detail",
    ),
    path("quotations/", SavedQuotationListCreateView.as_view(), name="carehub-quotations"),
    path(
        "emergency-dispatch/",
        EmergencyDispatchListCreateView.as_view(),
        name="carehub-emergency-dispatch",
    ),
    path(
        "emergency-dispatch/<uuid:dispatch_id>/",
        EmergencyDispatchDetailView.as_view(),
        name="carehub-emergency-dispatch-detail",
    ),
]
