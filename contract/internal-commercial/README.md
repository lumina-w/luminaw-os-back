# Internal commercial contract (vendored)

`v1/openapi.yaml` is a byte-identical copy of
`contracts/internal-commercial/v1/openapi.yaml` in `lumina-w/dev-standards`
at tag `v0.7.3` (contract 1.0.2, Internal Product Integration Standard
1.0.2). Lúmina OS is the only consumer of this contract; every product serves
it under `/internal/commercial/v1`.

Never edit it here: change it in `dev-standards`, release a tag, then copy
both files into this folder in the PR that adapts the `integrations` app.

`integrations/tests/test_contract.py` checks the checksum in `v1/SHA256SUMS`
and that every producer response used by the tests has exactly the properties
of its contract schema, so the client is tested against real contract shapes.
