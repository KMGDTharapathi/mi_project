from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import MIProductRateViewSet
from .auth_views import login_view, logout_view, me_view

router = DefaultRouter()
router.register(r'mi-product-rates', MIProductRateViewSet)

urlpatterns = [
    path('api/', include(router.urls)),
    path('api/auth/login/', login_view),
    path('api/auth/logout/', logout_view),
    path('api/auth/me/', me_view),
]