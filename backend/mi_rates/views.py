from rest_framework import viewsets
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from .models import SIA_MI_PRODUCT_RATES
from .serializers import MIProductRateSerializer

class MIProductRateViewSet(viewsets.ModelViewSet):
    queryset = SIA_MI_PRODUCT_RATES.objects.all().order_by('-CREATED_DATE')
    serializer_class = MIProductRateSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]