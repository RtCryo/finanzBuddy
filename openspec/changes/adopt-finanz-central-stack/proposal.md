# Proposal

## Why

homeBuddy moves to one central Compose project (root change [`add-homebuddy-central-stack`](https://github.com/RtCryo/homeBuddy/blob/main/openspec/changes/add-homebuddy-central-stack/proposal.md)). finanzBuddy's stack still defines its own Traefik with Let's Encrypt, publishes its UI and gateway ports, shares a Compose `default` network across the whole stack, and uses the Kafka `EXTERNAL` listener on the host. The central stack needs finanzBuddy to join the central edge and its own internal networks only, with container-name service keys, the shared hardening baseline, and persistent Kafka data.

## What Changes

- finanzBuddy's `docker-compose.yml` becomes a service file that the root Compose file includes. Service keys become the container names: `finanzbuddy-postgres`, `finanzbuddy-kafka`, `finanzbuddy-kafka-exporter`, `finanzbuddy-minio`, `finanzbuddy-api-gateway`, `finanzbuddy-parser-service`, and `finanzbuddy-ui`.
- The service-local Traefik, its labels, its `traefik-acme` volume, and the Let's Encrypt settings are removed. The central edge serves `finanz.<HOMEBUDDY_DOMAIN>` (**BREAKING**).
- The UI leaves the `homebuddy` network and joins `finanzbuddy-identity`, where it reaches the gateway by container name and authBuddy as `auth`. The gateway joins `finanzbuddy-identity` too. Containers of the data tier share the internal network `finanzbuddy-backend`.
- The data volumes are renamed `finanzbuddy-postgres-data` and `finanzbuddy-minio-data`, and Kafka gets its own volume `finanzbuddy-kafka-data`, so that no volume key collides with another service inside the project `homebuddy`.
- Kafka keeps its log on a named volume, and the `EXTERNAL` listener is removed. Kafka is reachable only inside `finanzbuddy-backend`.
- The UI moves to unprivileged nginx on port 8080 and proxies to upstreams by container name. It sets the client address from the forwarded headers.
- Every container meets the hardening baseline of `homebuddy-container-hardening`, with the users, writable paths, and limits in design.md.
- `docker-compose.override.yml` is removed. Its host ports are dropped, and local builds move to the root build mode.
- `.env.example` marks the database, object-storage, and internal API secrets as `@generate`, and drops the Traefik variables.
- The UI proxy no longer forwards the gateway's `/internal` endpoints; the parser service calls the gateway directly.
- **BREAKING**: finanzBuddy no longer starts from its own folder, and its UI is no longer published on a host port.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `compose-deployment`: HTTPS and certificate state move to the central edge, the UI and infrastructure routing change, the identity and metrics networks change, and the override file and release build change. The service gains the central-stack, network, Kafka, hardening, and secret requirements.
- `local-kafka`: the broker loses its host endpoint and is reachable from containers only.

## Impact

- `docker-compose.yml`, `docker-compose.override.yml` (removed), `.env.example`, `ui/` (nginx configuration and port), `README.md` (production deployment and network instructions), `docs/ARCHITECTURE.md`, the three module READMEs, and the scope note of `docs/HOMEBUDDY_IDENTITY_MIGRATION.md`.
- No change to application behavior, the API, the document flow, the Kafka topics, or the database schema. Statement uploads of up to 15 MiB pass the edge's 16 MiB body limit for finanzBuddy (root capability `homebuddy-edge`); the application itself is unchanged.
- Depends on the root bootstrap, shared networks, and build file of `add-homebuddy-central-stack`, and on `adopt-auth-central-stack` for the identity service.
- The root capabilities `homebuddy-stack`, `homebuddy-edge`, `homebuddy-container-hardening`, and `homebuddy-deployment` are referenced, not restated.
