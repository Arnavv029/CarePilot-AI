from django.urls import path
from .views import (
    CheckEligibilityView,
    EligibilityHistoryView,
    SavedSchemeDeleteView,
    SavedSchemeListCreateView,
    SchemeCategoriesView,
    SchemeDetailView,
    SchemeListView,
    SchemeSearchView,
    SchemeStatesView,
)

urlpatterns = [
    path("", SchemeListView.as_view(), name="schemes-list"),
    path("search/", SchemeSearchView.as_view(), name="schemes-search"),
    path("categories/", SchemeCategoriesView.as_view(), name="schemes-categories"),
    path("states/", SchemeStatesView.as_view(), name="schemes-states"),
    path("check-eligibility/", CheckEligibilityView.as_view(), name="schemes-check-eligibility"),
    path("eligibility-history/", EligibilityHistoryView.as_view(), name="schemes-eligibility-history"),
    path("saved/", SavedSchemeListCreateView.as_view(), name="schemes-saved"),
    path("saved/<uuid:item_id>/", SavedSchemeDeleteView.as_view(), name="schemes-saved-delete"),
    path("<str:identifier>/", SchemeDetailView.as_view(), name="schemes-detail"),
]
