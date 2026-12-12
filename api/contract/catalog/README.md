# Product catalog contract (vendored)

`v1/openapi.yaml` is a byte-identical copy of `contract/catalog/v1/openapi.yaml`
in `lumina-w/mikairo-back` (`main`, commit `db54a2d`, catalog contract 1.0.0,
mikairo-back ADR 0016). Lúmina OS reads the `/internal/catalog/v1` operations
of it to replicate each product's catalog (product copy, features, plans and
FAQs); the public `/api/v1/public` operations serve the product's own landing,
guide and app.

Never edit it here: change it in the producer, then copy both files into this
folder in the PR that adapts `integrations/catalog.py`.

`integrations/tests/test_catalog.py` checks the checksum in `v1/SHA256SUMS` and
that every catalog response the fake producer serves matches its contract
schema.
