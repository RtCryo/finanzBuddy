# Design

## Context

The root change `add-homebuddy-central-stack` defines the central project, the shared networks, the edge, the hardening baseline, and the host-port rule. This change applies them to finanzBuddy. Decisions that the root change already makes are referenced by number and are not repeated.

## Decisions

### 1. Service keys and networks

Service keys are the container names (root decision 1). Each service keeps its existing DNS name as an alias on `finanzbuddy-backend`, so the environment values `DB_HOST: postgres`, `KAFKA_BOOTSTRAP_SERVERS: kafka:9092`, `MINIO_ENDPOINT: http://minio:9000`, and `GATEWAY_BASE_URL: http://api-gateway:8080` keep working unchanged.

| Container | Networks | Aliases on `finanzbuddy-backend` |
|---|---|---|
| `finanzbuddy-postgres` | `finanzbuddy-backend` | `postgres` |
| `finanzbuddy-kafka` | `finanzbuddy-backend` | `kafka` |
| `finanzbuddy-minio` | `finanzbuddy-backend` | `minio` |
| `finanzbuddy-api-gateway` | `finanzbuddy-backend`, `finanzbuddy-identity`, `finanzbuddy-metrics` | `api-gateway` |
| `finanzbuddy-parser-service` | `finanzbuddy-backend`, `finanzbuddy-metrics` | none |
| `finanzbuddy-kafka-exporter` | `finanzbuddy-backend`, `finanzbuddy-metrics` | none |
| `finanzbuddy-ui` | `homebuddy-edge`, `finanzbuddy-identity` | none |

`finanzbuddy-backend` is declared in this file with `internal: true`. The external networks `homebuddy-edge`, `finanzbuddy-identity`, and `finanzbuddy-metrics` come from the root bootstrap. The UI does not join `finanzbuddy-backend` (root `homebuddy-deployment`: a UI never joins a backend network). The UI reaches the gateway by its container name over `finanzbuddy-identity`, and authBuddy as `auth` over the same network.

The service-local `default` network and the `homebuddy` network are removed.

### 2. Kafka: persistent log, one listener by default

Kafka stores its log under `/tmp` unless configured otherwise, and `/tmp` is a tmpfs in the hardened container. This change sets `KAFKA_LOG_DIRS=/var/lib/kafka/data` and mounts the new named volume `finanzbuddy-kafka-data` there, so that messages survive recreating `finanzbuddy-kafka` (task 5.2). The Kafka container runs as UID 1000.

The configuration keeps the `CONTROLLER` and `INTERNAL` listeners only. The `EXTERNAL` listener is removed from `KAFKA_LISTENERS`, `KAFKA_ADVERTISED_LISTENERS`, and `KAFKA_LISTENER_SECURITY_PROTOCOL_MAP`.

### 3. Hardening baseline per container

Every container carries the common fields of root decision 8. The values that differ are these:

| Container | User | Writable paths | Memory / PIDs | Capabilities |
|---|---|---|---|---|
| `finanzbuddy-postgres` | `70:70` | `finanzbuddy-postgres-data` volume at `/var/lib/postgresql`; tmpfs at `/var/run/postgresql` and `/tmp` | 512m / 256 | none |
| `finanzbuddy-kafka` | `1000` | `finanzbuddy-kafka-data` volume at `/var/lib/kafka/data`; tmpfs at `/tmp` | 1g / 512 | none |
| `finanzbuddy-minio` (SeaweedFS) | the image's non-root user, if it has one | `finanzbuddy-minio-data` volume at `/data`; tmpfs at `/tmp` | 512m / 256 | none, unless the image needs root; then an exception in `security/hardening-exceptions.json` with the reason |
| `finanzbuddy-kafka-exporter` | the image's non-root user, if it has one | tmpfs at `/tmp` | 128m / 64 (starting value, not in root decision 8) | none, unless the image needs root; then an exception |
| `finanzbuddy-api-gateway`, `finanzbuddy-parser-service` | `app` | tmpfs at `/tmp` | 768m / 512 | none |
| `finanzbuddy-ui` (`nginx-unprivileged`, port 8080) | `101` | tmpfs at `/tmp` and `/var/cache/nginx` | 64m / 64 | none |

Volume keys carry the service prefix, because Compose volume keys are scoped to the project `homebuddy` (as in calendarBuddy design decision 1). `finanzbuddy-postgres-data` and `finanzbuddy-minio-data` replace `postgres-data` and `minio-data`, and `finanzbuddy-kafka-data` is new. The starting limits follow root decision 8 and are tuned during root task 6.2.

### 4. Edge and UI

The root Traefik serves `finanz.<HOMEBUDDY_DOMAIN>` and `finanz.localhost` (root `homebuddy-edge`). The UI's labels and the service-local Traefik are removed. The UI listens on port 8080 with `nginx-unprivileged`. Its upstreams are `finanzbuddy-api-gateway:8080` for `/api/`, and `auth:8080` for `/api/auth/`, which the UI proxies over `finanzbuddy-identity`. Its `real_ip_header` is `X-Forwarded-For` with `set_real_ip_from` for the private ranges, so that the gateway sees the device address (root decision 9). The UI does not serve `/actuator` (existing requirement, unchanged). It answers 404 for `/api/internal` in the same way: only the parser service uses these endpoints, and it calls the gateway directly, while the edge makes the UI proxy reachable from the whole home network.

The 16 MiB request-body limit for statement uploads is applied by the edge (root `homebuddy-edge`, finanzBuddy route), and the gateway's own limit stays as it is.

### 5. Secrets and configuration

`DB_PASSWORD`, `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`, and `INTERNAL_API_KEY` are marked `@generate` in `.env.example`. The bootstrap generates them on first use and warns about the known placeholder values `finanzbuddy`, `minioadmin`, and `replace-with-a-strong-internal-api-key` in existing `.env` files without changing them. The Traefik variables `TRAEFIK_DOMAIN`, `TRAEFIK_ACME_EMAIL` are removed; the host name comes from `HOMEBUDDY_DOMAIN` in the root `.env`.

### 6. Local development

No host port is published in any mode. A developer reaches PostgreSQL, Kafka, or object storage with `docker exec`, and the UI at `https://finanz.localhost`. Local builds come from the root build file.

## Risks / Trade-offs

- [Kafka storage and the read-only root file system: the broker needs writable paths that the image does not declare] → Found in task 5.2 with the write probe of task 6.2; the fix is the volume and tmpfs above, not dropping `read_only`.
- [The SeaweedFS and Kafka exporter images may need root] → Each exception is recorded with its reason in `security/hardening-exceptions.json` (root task 4.1), not by weakening the baseline.
- [The 15 MiB upload path crosses the edge and the UI proxy] → The edge limit is 16 MiB (root `homebuddy-edge`); the UI's `client_max_body_size` must not be lower. Verified in task 5.2.
