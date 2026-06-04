from django.contrib import admin
from django.urls import path, include
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from core.invite_views import set_password_view

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/admin/set-password/", set_password_view, name="admin-set-password"),
    path("api/v1/", include("core.urls")),
    path("api/v1/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/v1/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
]
