# Compose Deployment Specification

## Purpose

This capability defines how finanzBuddy runs as part of the central homeBuddy stack: its containers and networks, how users reach it through the central edge, and how its images are built and released.

## Requirements

### Requirement: Route application requests through one public entry point
The central edge (root capability `homebuddy-edge`) SHALL route requests for `finanz.<HOMEBUDDY_DOMAIN>` and `finanz.localhost` to `finanzbuddy-ui`, and requests under `/api` SHALL continue to reach the API Gateway through the UI's proxy. The UI and the API Gateway SHALL NOT publish host ports in any mode.

#### Scenario: User opens the application domain
- **WHEN** a user requests the application root over HTTPS through `finanz.<HOMEBUDDY_DOMAIN>`
- **THEN** the UI is served through the central edge

#### Scenario: UI sends an API request
- **WHEN** a client requests an application API path under `/api`
- **THEN** the request reaches the API Gateway and its existing API path behavior is preserved

#### Scenario: Production services are accessed
- **WHEN** the central stack is running
- **THEN** public application traffic enters through the central edge rather than through a published UI or API Gateway port

### Requirement: Keep infrastructure services private in production
No mode SHALL publish host ports for internal infrastructure services (PostgreSQL, Kafka, and MinIO). These services SHALL be reachable only over `finanzbuddy-backend` by their alias names, so that the central edge is the only published entry point of homeBuddy.

#### Scenario: Production stack is running
- **WHEN** the central stack runs
- **THEN** PostgreSQL, Kafka, and MinIO are not published on host ports and are reachable only by the containers of `finanzbuddy-backend`

#### Scenario: Application service reaches infrastructure
- **WHEN** the API Gateway or parser service connects to PostgreSQL, Kafka, or MinIO
- **THEN** the connection uses the aliases `postgres`, `kafka`, and `minio` on `finanzbuddy-backend` without any published host port

### Requirement: Pin images to current supported versions
The Compose deployment SHALL pin its third-party service images and its Dockerfile base images to explicit tags that correspond to current, upstream-supported releases. Image version bumps SHALL be verified against a running stack before the change is considered complete, and SHALL NOT change application behavior other than picking up upstream fixes.

#### Scenario: Pinned image has a newer supported release
- **WHEN** a pinned image tag is behind the current upstream-supported release within a compatible version line
- **THEN** the pin is updated to the current supported tag rather than left on the stale tag

#### Scenario: Bump would require a breaking major upgrade
- **WHEN** the only newer release for an image is a major version that would require application or data-migration changes
- **THEN** the image stays on its current supported major line and the newer major is recorded as an open question rather than applied silently

#### Scenario: Stack is verified after version bumps
- **WHEN** image pins have been updated
- **THEN** the local Compose stack builds and pulls the updated images, `docker compose config` is valid, all services reach a healthy state, and the application is reachable end-to-end before the change is considered done

#### Scenario: Tags remain explicit
- **WHEN** an image pin is updated
- **THEN** the tag remains an explicit version and is not replaced with a floating tag such as `latest`

### Requirement: Object storage uses a maintained, supported backend
The Compose deployment's object storage SHALL be provided by a maintained, upstream-supported, S3-compatible backend whose image is publicly obtainable or reproducibly built from source. It SHALL NOT depend long-term on a frozen or unmaintained image that no longer receives updates or security patches. The choice of backend SHALL be recorded with its rationale.

#### Scenario: Object-storage backend is selected
- **WHEN** the object-storage backend for the stack is chosen or reaffirmed
- **THEN** it is an S3-compatible backend that is either published as a currently-maintained image or reproducibly built from source, and the decision and its rationale are recorded in the repository

#### Scenario: Backend depends on an unmaintained image
- **WHEN** the object-storage service would otherwise rely on a frozen or end-of-life image that no longer receives updates
- **THEN** that reliance is treated as a defect to resolve, not an acceptable long-term state, and is either replaced or explicitly recorded as a time-bound stopgap with a follow-up

### Requirement: Object-storage backend changes preserve document behavior and are verified
When the object-storage backend is changed (replaced, upgraded, or moved to a managed endpoint), the change SHALL preserve document upload and download behavior through the existing S3 client, and SHALL be verified against a running stack before being considered complete.

#### Scenario: Backend is replaced
- **WHEN** the `minio` object-storage service is repointed to a different S3-compatible backend or a managed endpoint
- **THEN** the API Gateway and parser service reach it through their existing `MINIO_*` endpoint/credentials configuration without application source changes, and the previously required bucket is available

#### Scenario: Stack is verified after a backend change
- **WHEN** the object-storage backend has been changed
- **THEN** `docker compose config` is valid, all services reach a healthy state, and an end-to-end document upload, parse, and download round-trip succeeds against the new backend before the change is considered done

### Requirement: finanzBuddy reaches the homeBuddy identity service
The UI and the API Gateway SHALL join the external, internal-only network `finanzbuddy-identity` defined by the root capability `homebuddy-deployment`, on which authBuddy is reachable as `auth`. Under `/api/auth/`, the UI SHALL forward only the paths `/api/auth/token`, `/api/auth/refresh`, and `/api/auth/logout` and answer everything else with 404. The API Gateway SHALL NOT join `homebuddy-edge`. The gateway SHALL be configured with the identity service's JWKS URI and issuer through environment variables and SHALL NOT require `JWT_SECRET`.

#### Scenario: Sign in through the UI proxy
- **WHEN** the browser exchanges a code at `/api/auth/token` on the finanzBuddy origin
- **THEN** the request reaches authBuddy over `finanzbuddy-identity` and the issued token is accepted by the gateway

#### Scenario: Gateway fetches the signing keys
- **WHEN** the gateway validates a token with an unknown key id
- **THEN** it fetches `http://auth:8080/.well-known/jwks.json` over `finanzbuddy-identity`

#### Scenario: Gateway is not reachable from another stack
- **WHEN** a container of calendarBuddy resolves `finanzbuddy-api-gateway`
- **THEN** the name does not resolve

#### Scenario: Missing network
- **WHEN** the central stack starts on a host where `finanzbuddy-identity` does not exist
- **THEN** startup fails with a message naming the network, and the root bootstrap creates it

#### Scenario: Password through the product's host
- **WHEN** a client requests `/api/auth/login`, `/api/auth/register`, `/api/auth/authorize`, or a path that normalizes to one of them on this origin
- **THEN** the response is 404 and the request does not reach authBuddy

#### Scenario: Cookies and origin
- **WHEN** a browser renews its token through this origin
- **THEN** authBuddy receives the cookie, the `Origin` header, and the client's address, and a cookie it sets reaches the browser unchanged

### Requirement: Metrics targets join the central monitoring network
`finanzbuddy-api-gateway`, `finanzbuddy-parser-service`, and `finanzbuddy-kafka-exporter` SHALL join the external, internal-only network `finanzbuddy-metrics` defined by the root capability `homebuddy-monitoring`, so the central Prometheus can scrape them by container name. The stack SHALL NOT run its own Prometheus or Grafana, and SHALL NOT publish host ports for monitoring. The root bootstrap creates the network; the service README SHALL NOT ask for a manual `docker network create`.

#### Scenario: Central Prometheus scrapes the stack
- **WHEN** the central Prometheus connects to `finanzbuddy-api-gateway:8080`, `finanzbuddy-parser-service:8080`, or `finanzbuddy-kafka-exporter:9308`
- **THEN** the connection succeeds over `finanzbuddy-metrics`

#### Scenario: No local monitoring services
- **WHEN** the finanzBuddy stack is running
- **THEN** no `finanzbuddy-prometheus` or `finanzbuddy-grafana` container exists

#### Scenario: Missing metrics network
- **WHEN** the central stack starts on a host where `finanzbuddy-metrics` does not exist
- **THEN** startup fails with a message naming the network

### Requirement: The UI proxy does not serve metrics endpoints
The UI SHALL NOT serve the gateway's `/actuator` paths through its `/api/` proxy, including variants that normalize to them such as `/api/auth/../actuator/prometheus`, as required by the root capability `homebuddy-monitoring`.

#### Scenario: Metrics through the UI origin
- **WHEN** a browser requests `/api/actuator/prometheus` or `/api/auth/../actuator/prometheus` on the finanzBuddy origin
- **THEN** the response is 404 and no metrics are returned

### Requirement: Production runs the released finanzBuddy images
The Compose file SHALL run `finanzbuddy-api-gateway`, `finanzbuddy-parser-service`, and `finanzbuddy-ui` from `ghcr.io/rtcryo/finanzbuddy-<component>:${FINANZBUDDY_VERSION}` without `build:` sections, and SHALL fail with a message naming `FINANZBUDDY_VERSION` when the variable is unset, as root capability `homebuddy-delivery` requires. The repository SHALL NOT contain `docker-compose.override.yml`. Local builds of the three components SHALL come from the root build mode and be tagged `finanzbuddy-<component>:dev`. `.env.example` SHALL define `FINANZBUDDY_VERSION` with the latest released version. Infrastructure services keep their pinned upstream images.

#### Scenario: Deploy a release
- **WHEN** an operator sets `FINANZBUDDY_VERSION=1.0.0` in `.env` and runs `scripts/homebuddy.sh up` in the root workspace
- **THEN** the finanzBuddy application containers run the `1.0.0` images and keep their networks and aliases

#### Scenario: Version variable missing
- **WHEN** the central stack starts while `FINANZBUDDY_VERSION` is unset
- **THEN** Compose fails with a message naming `FINANZBUDDY_VERSION`

#### Scenario: Local development
- **WHEN** a developer runs `scripts/homebuddy.sh up --build` in the root workspace
- **THEN** the three components are built from the working tree and tagged `finanzbuddy-<component>:dev`

### Requirement: finanzBuddy is a service of the central stack
The repository SHALL provide one Compose file, `docker-compose.yml`, which the root `docker-compose.yml` includes. That file SHALL define only the seven services `finanzbuddy-postgres`, `finanzbuddy-kafka`, `finanzbuddy-kafka-exporter`, `finanzbuddy-minio`, `finanzbuddy-api-gateway`, `finanzbuddy-parser-service`, and `finanzbuddy-ui`, each keyed by its container name (root capability `homebuddy-stack`). It SHALL NOT define Traefik, a Compose profile, a host port, a `default` network, or a `homebuddy` network membership. Configuration SHALL come from `.env`, documented by `.env.example`. Volume keys SHALL carry the `finanzbuddy-` prefix.

#### Scenario: Start with the central stack
- **WHEN** an operator runs `scripts/homebuddy.sh up` in the root workspace
- **THEN** the seven finanzBuddy containers start in the project `homebuddy`, and none of them publishes a host port

#### Scenario: Included files do not collide
- **WHEN** `docker compose config` runs in the root workspace
- **THEN** the finanzBuddy services appear once, keyed by their container names, next to the services of the other repositories

### Requirement: finanzBuddy network membership
`finanzbuddy-postgres`, `finanzbuddy-kafka`, and `finanzbuddy-minio` SHALL join only `finanzbuddy-backend`, with the aliases `postgres`, `kafka`, and `minio`. `finanzbuddy-api-gateway` SHALL join `finanzbuddy-backend` with the alias `api-gateway`, `finanzbuddy-identity`, and `finanzbuddy-metrics`. `finanzbuddy-parser-service` and `finanzbuddy-kafka-exporter` SHALL join `finanzbuddy-backend` and `finanzbuddy-metrics`. `finanzbuddy-ui` SHALL join `homebuddy-edge` and `finanzbuddy-identity`, and SHALL NOT join any backend or metrics network. `finanzbuddy-backend` SHALL be declared internal in this file. The external networks SHALL be declared external and created by the root bootstrap.

#### Scenario: A UI cannot reach the data tier
- **WHEN** a process in `finanzbuddy-ui` connects to `postgres`, `kafka`, `minio`, or `finanzbuddy-postgres`
- **THEN** the name does not resolve and the connection fails

#### Scenario: The parser reaches the gateway
- **WHEN** `finanzbuddy-parser-service` connects to `http://api-gateway:8080`
- **THEN** the request reaches `finanzbuddy-api-gateway` over `finanzbuddy-backend`

### Requirement: Kafka keeps its log on a volume and has no host listener
`finanzbuddy-kafka` SHALL store its log in the named volume `finanzbuddy-kafka-data` at `/var/lib/kafka/data` (`KAFKA_LOG_DIRS`), so that messages survive recreating the container. It SHALL define only the `CONTROLLER` and `INTERNAL` listeners and SHALL NOT advertise an `EXTERNAL` listener, so that no host client reaches it.

#### Scenario: Messages survive a recreated broker
- **WHEN** `finanzbuddy-kafka` is recreated after messages were produced
- **THEN** the messages remain readable from the same topics

#### Scenario: No host listener
- **WHEN** the central stack runs
- **THEN** no host port reaches Kafka and the advertised listeners contain no host name

### Requirement: Hardening baseline for finanzBuddy containers
Every container of this file SHALL meet the baseline of root capability `homebuddy-container-hardening`. `finanzbuddy-postgres` SHALL run as `70:70`, `finanzbuddy-kafka` as `1000`, `finanzbuddy-api-gateway`, and `finanzbuddy-parser-service` as `app`, and `finanzbuddy-ui` as `101`. `finanzbuddy-minio` and `finanzbuddy-kafka-exporter` SHALL run as their image's non-root user where the image has one; where it does not, the container SHALL be listed as an exception with its reason in root `security/hardening-exceptions.json`. Writable paths SHALL be the named volumes and tmpfs mounts listed in design decision 3, and no container SHALL hold a Linux capability.

#### Scenario: Write outside the writable paths
- **WHEN** a process in `finanzbuddy-api-gateway` tries to create a file in `/app`
- **THEN** the write fails with a read-only file system error and the gateway keeps answering requests

#### Scenario: Inspect the running containers
- **WHEN** an operator inspects the finanzBuddy containers
- **THEN** each shows `no-new-privileges`, no added capabilities, a read-only root file system, its user above or a listed exception, and its memory and process limits

### Requirement: Secrets and example configuration
`.env.example` SHALL mark `DB_PASSWORD`, `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`, and `INTERNAL_API_KEY` with the value `@generate`, so that the bootstrap generates them on first use (root capability `homebuddy-stack`). It SHALL NOT contain a working password or key. It SHALL NOT define `TRAEFIK_DOMAIN` or `TRAEFIK_ACME_EMAIL`; the host name comes from `HOMEBUDDY_DOMAIN` in the root `.env`.

#### Scenario: Fresh checkout
- **WHEN** the bootstrap creates `.env` from `.env.example` on a machine without one
- **THEN** the database, object-storage, and internal API values are generated and differ from every example value

### Requirement: The UI serves unprivileged on port 8080 behind the edge
The UI SHALL run `nginx-unprivileged` and listen on port 8080. The paths it forwards under `/api/auth/` SHALL go to `http://auth:8080/auth/` and its other `/api/` paths to `http://finanzbuddy-api-gateway:8080` over `finanzbuddy-identity`. It SHALL set the client address from `X-Forwarded-For` for requests from private-range proxies (root decision 9). Its request body limit for `/api/` upload paths SHALL allow the 16 MiB edge limit.

#### Scenario: Upload through the edge
- **WHEN** a signed-in browser uploads a 15 MiB statement through `https://finanz.<HOMEBUDDY_DOMAIN>`
- **THEN** the request passes the edge and the UI and reaches the gateway, which applies its own file size limit

#### Scenario: Client address reaches the gateway
- **WHEN** a device behind the edge sends a request to `/api/`
- **THEN** the gateway receives, in `X-Forwarded-For`, the address that the edge received for the client (root capability `homebuddy-edge`), not the edge's own address

### Requirement: The UI proxy does not serve internal endpoints
The UI SHALL NOT serve the gateway's `/internal` paths through its `/api/` proxy, including variants that normalize to them such as `/api/auth/../internal/documents/1/status`. Backend services SHALL keep reaching these paths directly over `finanzbuddy-backend`.

#### Scenario: Internal endpoint through the UI origin
- **WHEN** a client requests `/api/internal/documents/1/status` or `/api/auth/../internal/documents/1/status` on the finanzBuddy origin, with or without the internal API key
- **THEN** the response is 404 and the request does not reach the gateway

#### Scenario: Parser reports a status
- **WHEN** `finanzbuddy-parser-service` calls `http://api-gateway:8080/internal/documents/{id}/status` with the internal API key
- **THEN** the gateway handles the request

## Related implementation and history

- Documentation: [deployment and infrastructure map](../../../docs/README.md#subsystem-map), [architecture](../../../docs/ARCHITECTURE.md)
- Implementation: [`docker-compose.yml`](../../../docker-compose.yml)
- History: [Traefik](../../changes/archive/2026-09-30-add-traefik-compose/), [storage alternatives](../../changes/archive/2026-09-30-evaluate-minio-alternatives/), [Kafka migration](../../changes/archive/2026-09-30-migrate-compose-kafka-to-apache-kafka/), [image versions](../../changes/archive/2026-09-30-update-compose-image-versions/), [monitoring](../../changes/archive/2026-10-10-grafana-prometheus-monitoring/), [central stack](../../changes/archive/2026-12-05-adopt-finanz-central-stack/)
