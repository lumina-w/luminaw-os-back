from django.contrib import admin

from handbook.models import HandbookArticle, HandbookSection


@admin.register(HandbookSection)
class HandbookSectionAdmin(admin.ModelAdmin):
    list_display = ["title_en", "slug", "position"]


@admin.register(HandbookArticle)
class HandbookArticleAdmin(admin.ModelAdmin):
    list_display = ["title_en", "section", "module", "position", "updated_at"]
    list_filter = ["section"]
