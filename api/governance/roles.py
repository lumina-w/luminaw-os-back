from django.db import models


class OSRole(models.TextChoices):
    """Business roles from api/docs/roles-and-permissions.md. The user's group carries the role."""

    OWNER = "owner", "Owner"
    DEVELOPMENT = "development", "Development"
    COMMERCIAL = "commercial", "Commercial"
    READ_ONLY = "read_only", "Read only"


class Section(models.TextChoices):
    CATALOG = "catalog", "Products and services"
    TECHNICAL = "technical", "Links, tools and processes"
    COMMERCIAL = "commercial", "Clients, opportunities and commercial metrics"


ROLE_GROUPS = {
    "os-owner": OSRole.OWNER,
    "os-development": OSRole.DEVELOPMENT,
    "os-commercial": OSRole.COMMERCIAL,
    "os-read-only": OSRole.READ_ONLY,
}
GROUP_OF_ROLE = {role: group for group, role in ROLE_GROUPS.items()}

# The sections the owner may grant to each role. Development reaches commercial data only when granted.
ALLOWED_SECTIONS = {
    OSRole.DEVELOPMENT: {Section.CATALOG, Section.TECHNICAL, Section.COMMERCIAL},
    OSRole.COMMERCIAL: {Section.CATALOG, Section.COMMERCIAL},
    OSRole.READ_ONLY: {Section.CATALOG, Section.TECHNICAL, Section.COMMERCIAL},
}
# Sections in which a role may request changes, once the owner enables it. Catalog writes stay with the owner.
REQUESTABLE_SECTIONS = {
    OSRole.DEVELOPMENT: {Section.TECHNICAL},
    OSRole.COMMERCIAL: {Section.COMMERCIAL},
}
DEFAULT_SECTIONS = {
    OSRole.DEVELOPMENT: [Section.CATALOG, Section.TECHNICAL],
    OSRole.COMMERCIAL: [Section.CATALOG, Section.COMMERCIAL],
    OSRole.READ_ONLY: [Section.CATALOG],
}
