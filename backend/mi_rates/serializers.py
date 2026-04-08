from rest_framework import serializers
from .models import SIA_MI_PRODUCT_RATES

class MIProductRateSerializer(serializers.ModelSerializer):
    class Meta:
        model = SIA_MI_PRODUCT_RATES
        fields = '__all__'
        read_only_fields = ['SR_ID', 'CREATED_DATE', 'UPDATED_DATE']