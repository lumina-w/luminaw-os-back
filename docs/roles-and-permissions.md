# Lúmina OS roles and permissions

**Status: implemented** in the `governance` app: roles, product scope, sections, change approval (`governance.Approval`, with its decision history) invitations with owner approval (`governance.Invitation`) the change log with before/after diffs (`governance.ChangeRecord`) and agent principals with API tokens (`governance.Agent`). Owner accounts are still created in Django admin.

## General rules

- The owner manages users, invitations, roles, assigned products and permissions from OS.
- Roles are default baselines. The owner assigns products and adjusts each person's permissions within the limits of their role.
- Collaborator access is restricted to the authorized products and sections, both in the views and in the backend. Lists and metrics include only authorized information.
- Access to a link in OS does not grant access to external services. Repositories, servers and platforms keep their own permissions.
- Exceptions to the owner's access will be defined during implementation.

## Owner

- General access to every product, section, data set, user, setting and integration.
- Can view, create, edit and delete information, and manage permissions and invitations.
- Their own changes apply directly.
- Approves or rejects user access and every change request from Development or Commercial.

## Development

- Access only to the assigned products and the authorized technical sections.
- As a baseline, views repositories, documentation, public links, frontend and backend components, databases, integrations, environments, deployments, tools and processes, as they apply to each product and are available in OS.
- The owner can enable permissions to request changes to technical information, tools, processes and integrations, or deployment actions when OS offers them.
- Every creation, edit or deletion, and every deployment action that affects an environment, needs the owner's prior approval to apply.
- Commercial information is not included by default; access to it needs the owner's authorization.

## Commercial

- Access only to the assigned products and the authorized commercial sections.
- Views the leads, clients, opportunities and commercial metrics available for those products, according to the granted permissions. Lead qualification and conversion are owner-only.
- The owner can enable permissions to request the management of commercial and sales information.
- Every creation, edit or deletion needs the owner's prior approval to apply.

## Read only

- Views only the products and sections the owner assigns.
- Can never create, edit or delete information, nor request edit permissions.

## Invitations and user administration

1. The owner creates an invitation with the email, role, products and permissions.
2. OS generates a unique, single-use, expiring link; it can also show it as a QR code.
3. The person accepts the invitation, creates their account and sets up two-step verification.
4. The account stays pending until the owner approves or rejects its access.
5. The owner can view invitations and users, change permissions, suspend or reactivate accounts and revoke invitations.

## Change approval

- Every creation, edit or deletion requested by Development or Commercial stays pending before it applies, even when the person has permission to request it.
- The owner reviews who requests the change, the affected product and the proposed content, and can approve or reject it.
- A history of requests and decisions, and of access changes, is kept.
