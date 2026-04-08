from django.db import models

class SIA_MI_PRODUCT_RATES(models.Model):
    
    SR_ID = models.CharField(max_length=10, unique=True, editable=False)
    SERVICE = models.CharField(max_length=255)
    EXECUTIVE_LEVEL = models.CharField(max_length=255)
    RATE = models.DecimalField(max_digits=12, decimal_places=1)
    CREATED_DATE = models.DateTimeField(auto_now_add=True)
    CREATED_USER = models.CharField(max_length=100)
    UPDATED_DATE = models.DateTimeField(auto_now=True)
    UPDATED_USER = models.CharField(max_length=100, null=True, blank=True)
    STATUS = models.CharField(max_length=10, choices=[('Active', 'Active'), ('Inactive', 'Inactive')])
    ATTACHMENT = models.FileField(upload_to='attachments/', null=True, blank=True)
    COMMENTS = models.CharField(max_length=500, null=True, blank=True)

    def save(self, *args, **kwargs):
        # Auto-generate SR_ID like SR001, SR002...
        if not self.SR_ID:
            last = SIA_MI_PRODUCT_RATES.objects.order_by('id').last()
            next_num = (last.id + 1) if last else 1
            
            while SIA_MI_PRODUCT_RATES.objects.filter(SR_ID=f'SR{next_num:03d}').exists():
                next_num += 1
            self.SR_ID = f'SR{next_num:03d}'
        super().save(*args, **kwargs)

    def __str__(self):
        return self.SR_ID

    class Meta:
        db_table = 'SIA_MI_PRODUCT_RATES'