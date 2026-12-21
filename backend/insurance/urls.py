from django.urls import path
from .views import (
    CompareInsuranceView,
    FindInsuranceView,
    InsuranceCompanyListView,
    InsuranceNetworkHospitalsView,
    InsurancePlanDetailView,
    InsurancePlanListView,
)

urlpatterns = [
    path("companies/", InsuranceCompanyListView.as_view(), name="insurance-companies"),
    path("plans/", InsurancePlanListView.as_view(), name="insurance-plans-list"),
    path("find/", FindInsuranceView.as_view(), name="insurance-find"),
    path("compare/", CompareInsuranceView.as_view(), name="insurance-compare"),
    path(
        "plans/<str:identifier>/hospitals/",
        InsuranceNetworkHospitalsView.as_view(),
        name="insurance-plan-hospitals",
    ),
    path("plans/<str:identifier>/", InsurancePlanDetailView.as_view(), name="insurance-plan-detail"),
]
