from django.contrib import admin

from .models import Membership


@admin.register(Membership)
class MembershipAdmin(admin.ModelAdmin):
    list_display = ["user", "updated_at"]
    filter_horizontal = ["products"]
    search_fields = ["user__username", "user__email"]
