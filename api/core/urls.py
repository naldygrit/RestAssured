from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from core.api_views import CurrentUserView, FeatureFlagsView, HealthView
from core.serializers import CustomTokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer


urlpatterns = [
    path("health/", HealthView.as_view(), name="health"),
    path("auth/token/", CustomTokenObtainPairView.as_view(), name="token-obtain"),
    path("auth/token/refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("auth/me/", CurrentUserView.as_view(), name="auth-me"),
    path("flags/", FeatureFlagsView.as_view(), name="feature-flags"),
]
