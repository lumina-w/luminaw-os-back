"""Internal handbook: every OS member reads it; only the owner writes it."""

from rest_framework import serializers, viewsets
from rest_framework.permissions import SAFE_METHODS

from governance.access import access_for
from handbook.models import HandbookArticle, HandbookSection

from api.approvals import ApprovalRequestMixin
from api.permissions import IsVerifiedOSUser


class HandbookPermission(IsVerifiedOSUser):
    message = "Only the owner edits the handbook."

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        return request.method in SAFE_METHODS or access_for(request.user).is_owner


class HandbookArticleSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = HandbookArticle
        fields = ["id", "slug", "title_en", "title_es", "summary_en", "summary_es", "module", "position"]


class HandbookSectionSerializer(serializers.ModelSerializer):
    articles = HandbookArticleSummarySerializer(many=True, read_only=True)

    class Meta:
        model = HandbookSection
        fields = ["id", "slug", "title_en", "title_es", "position", "articles"]


class HandbookArticleSerializer(serializers.ModelSerializer):
    class Meta:
        model = HandbookArticle
        fields = [
            "id",
            "section",
            "slug",
            "title_en",
            "title_es",
            "summary_en",
            "summary_es",
            "body_en",
            "body_es",
            "module",
            "position",
            "updated_at",
        ]
        read_only_fields = ["updated_at"]


class HandbookViewSet(ApprovalRequestMixin, viewsets.ModelViewSet):
    permission_classes = [HandbookPermission]

    @property
    def access(self):
        return access_for(self.request.user)


class HandbookSectionViewSet(HandbookViewSet):
    """The table of contents: sections in order, each with its article summaries."""

    resource = "handbook-sections"
    queryset = HandbookSection.objects.prefetch_related("articles").all()
    serializer_class = HandbookSectionSerializer


class HandbookArticleViewSet(HandbookViewSet):
    """Articles by slug; `?module=<key>` lists the help articles of one frontend module."""

    resource = "handbook-articles"
    serializer_class = HandbookArticleSerializer
    lookup_field = "slug"

    def get_queryset(self):
        queryset = HandbookArticle.objects.all()
        module = self.request.query_params.get("module")
        return queryset.filter(module=module) if module else queryset
