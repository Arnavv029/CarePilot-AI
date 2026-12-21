from django.urls import path
from .views import (
    CompareHospitalsView,
    DoctorDiscoveryView,
    EstimateCostView,
    FacilityDiscoveryView,
    LabTestCatalogView,
    MLCostEstimatorView,
    MedicationListView,
    ProcedureListView,
    QuotationGenerateView,
    TreatmentListView,
)

urlpatterns = [
    path("procedures/", ProcedureListView.as_view(), name="navigator-procedures"),
    path("medications/", MedicationListView.as_view(), name="navigator-medications"),
    path("estimate-cost/", EstimateCostView.as_view(), name="navigator-estimate-cost"),
    path("ml-cost-estimator/", MLCostEstimatorView.as_view(), name="navigator-ml-cost-estimator"),
    path("treatments/", TreatmentListView.as_view(), name="navigator-treatments"),
    path("quotation/", QuotationGenerateView.as_view(), name="navigator-quotation"),
    path("facilities/", FacilityDiscoveryView.as_view(), name="navigator-facilities"),
    path("doctors/", DoctorDiscoveryView.as_view(), name="navigator-doctors"),
    path("compare-hospitals/", CompareHospitalsView.as_view(), name="navigator-compare"),
    path("lab-tests/", LabTestCatalogView.as_view(), name="navigator-lab-tests"),
]
