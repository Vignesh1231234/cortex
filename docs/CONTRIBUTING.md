# Contributing

1. Reproduce the problem or describe the desired behavior and affected layer.
2. Run the focused formatter and tests before opening a PR.
3. Update the OpenAPI types when HTTP behavior changes. Include a migration for schema changes.
4. Use synthetic inputs for examples and reports. Remove credentials, private text, and URLs from logs.
5. Describe verification, compatibility changes, and deployment implications in your PR.

Run `make lint`, `make test`, and `make bench` as relevant. For PostgreSQL and Redis integration tests, point `DATABASE_URL` and `REDIS_URL` at disposable services, apply `alembic upgrade head`, and set `CORTEX_INTEGRATION=1`.

