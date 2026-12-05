"""The minimum security checklist every product answers."""

CHECKLIST = {
    "branch_protection": "Branch protection on dev, stg and main with required checks.",
    "mfa": "MFA required for every account with access to the product.",
    "backup_verified": "A backup was restored and verified in the last 90 days.",
    "secrets_rotated": "Every credential of the product is within its rotation date.",
    "dependency_alerts": "Dependabot and code scanning are on, with no open critical alert.",
    "least_privilege": "Production access is limited to the people who need it.",
}
