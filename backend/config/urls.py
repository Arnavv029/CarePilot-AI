"""Root URL configuration for the Smart Healthcare Navigator backend."""

from django.conf import settings
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.generic import TemplateView

from navigator.views import HealthCheckView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", HealthCheckView.as_view(), name="api-health"),
    path("api/auth/", include("accounts.urls")),
    path("api/chat/", include("chat.urls")),
    path("api/navigator/", include("navigator.urls")),
    path("api/carehub/", include("carehub.urls")),
    path("api/schemes/", include("schemes.urls")),
    path("api/insurance/", include("insurance.urls")),
]

if getattr(settings, "HAS_FRONTEND_BUILD", False):
    urlpatterns += [
        re_path(
            r"^(?!api/|admin/|static/).*$",
            TemplateView.as_view(template_name="index.html"),
            name="spa-entry",
        )
    ]
