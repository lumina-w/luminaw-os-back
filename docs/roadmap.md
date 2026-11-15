# Roadmap

## Planned: product data synchronization

Replace manual client maintenance for connected products with secure, near-real-time synchronization.

### Scope

- Provide a read-only integration API for each product that exposes only the client data required by Lúmina W OS.
- Use a dedicated service identity per product with minimum read scopes and short-lived credentials.
- Receive signed `client.created`, `client.updated`, and `client.deleted` webhooks.
- Verify the webhook signature, timestamp, and event identifier before processing it.
- Upsert clients using the immutable pair of product and external client identifier.
- Retain a processed-event record so retries cannot create duplicate clients or commercial relationships.
- Run scheduled reconciliation from the source API to recover missed webhook deliveries.
- Store credentials only in deployment environment variables and record synchronization outcomes for audit and recovery.

### Constraints

- Product databases remain their own source of truth.
- Lúmina W OS must not connect directly to product databases.
- External links and repository files must not contain integration credentials.
- Synchronization must transmit and retain only data required by the panel.

### Completion criteria

- A client created, updated, or deleted in a connected product is reflected in Lúmina W OS without manual entry.
- Replayed webhook deliveries are safe and do not duplicate records.
- A reconciliation run restores consistency after a simulated missed delivery.
- Authentication, authorization, webhook validation, audit logs, and failure handling are covered by automated tests.
