# Tasks

## 1. Compose stack

- [x] 1.1 Rename the service keys to `finanzbuddy-postgres`, `finanzbuddy-kafka`, `finanzbuddy-kafka-exporter`, `finanzbuddy-minio`, `finanzbuddy-api-gateway`, `finanzbuddy-parser-service`, and `finanzbuddy-ui`, and update every `depends_on` and `condition` to match.
- [x] 1.2 Rename the volumes `postgres-data` to `finanzbuddy-postgres-data` and `minio-data` to `finanzbuddy-minio-data`, and update every reference to them.
- [x] 1.3 Set the networks and aliases of design decision 1: `finanzbuddy-backend` (internal, with the aliases `postgres`, `kafka`, `minio`, and `api-gateway`), `finanzbuddy-identity`, `finanzbuddy-metrics`, and `homebuddy-edge` for the UI. Remove the `default` and `homebuddy` networks.
- [x] 1.4 Remove the `traefik` service, the `traefik-acme` volume, every `traefik.*` label, and the `profiles` entry. Remove every `ports` entry.
- [x] 1.5 Add the `x-hardening` and `x-logging` anchors and apply the fields of root decision 8 to every service, with the users, writable paths, and limits of design decision 3.
- [x] 1.6 Give Kafka its own volume `finanzbuddy-kafka-data` at `/var/lib/kafka/data` and set `KAFKA_LOG_DIRS` to that path.
- [x] 1.7 Remove the `EXTERNAL` listener from `KAFKA_LISTENERS`, `KAFKA_ADVERTISED_LISTENERS`, and `KAFKA_LISTENER_SECURITY_PROTOCOL_MAP`.
- [x] 1.8 Check the non-root users of `finanzbuddy-minio` and `finanzbuddy-kafka-exporter`. For each image without one, add the exception with its reason to the root `security/hardening-exceptions.json`.
  - Result: `finanzbuddy-minio` runs as 1000:1000 and `finanzbuddy-kafka-exporter` as 65534, so neither needs an exception.
- [x] 1.9 Delete `docker-compose.override.yml`.

## 2. Configuration

- [x] 2.1 `.env.example`: mark `DB_PASSWORD`, `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`, and `INTERNAL_API_KEY` with `@generate`. Remove `TRAEFIK_DOMAIN` and `TRAEFIK_ACME_EMAIL`. Keep `FINANZBUDDY_VERSION` at the latest release.

## 3. UI

- [x] 3.1 Switch the UI image to `nginx-unprivileged` and its port to 8080, and update the healthcheck to `http://127.0.0.1:8080/`.
- [x] 3.2 Change the upstreams to `finanzbuddy-api-gateway:8080` for `/api/` and `auth:8080` for `/api/auth/`, and set `real_ip_header X-Forwarded-For` with `set_real_ip_from` for the private ranges.
- [x] 3.3 Set `client_max_body_size` for the upload paths so that the 16 MiB edge limit is the only limit.
- [x] 3.4 Answer 404 for `/api/internal` in `nginx.conf`, so that the gateway's internal endpoints are not reachable through the UI.
  - Result: through the central edge, `/api/internal` and its normalized variants return 404. Sent straight to the UI, a path with `;` reaches the gateway, which rejects it with 400 even with the key. The parser's direct calls still authenticate.

## 4. Documentation

- [x] 4.1 `README.md`: replace the production HTTPS section with the central workflow (`scripts/homebuddy.sh up`, the CA certificate, `HOMEBUDDY_DOMAIN`), and remove the manual `docker network create` instructions.
- [x] 4.2 `docs/ARCHITECTURE.md`: update the topology, the network table, and remove the port list; also remove the production profile and the Let's Encrypt description.

## 5. Verification

- [x] 5.1 Run `openspec validate adopt-finanz-central-stack --strict` in this repository.
- [x] 5.2 With the root change in place, `docker compose -f docker-compose.yml config` in the root workspace lists the seven containers, no `ports` for them, and no `EXTERNAL` listener.
  - Result: The root configuration lists the seven containers, none with `ports`, and Kafka has only the `INTERNAL` and `CONTROLLER` listeners.
- [x] 5.3 Run the root hardening check on the finanzBuddy containers and record the result.
  - Result: `scripts/ci/check-hardening.sh` passes all seven containers in the default and build modes, with no exception.

## 6. Review findings

- [x] 6.1 Update the `compose-smoke-test` job of `ci.yml` for the service key `finanzbuddy-minio` and the current volume: seed data as the service user, start the service, and check owner and content. The upgrade of a root-owned legacy volume is no longer tested: no data is migrated, and the non-root service cannot write to such a volume.
  - Result: All steps of the job pass in a throwaway project; a root-owned seeded volume leaves the service unhealthy (`/data` not writable).
- [x] 6.2 Document in `README.md` that the central stack is for fresh installations and that releases from before it cannot run in it.

## 7. Specification and instructions

- [x] 7.1 Add the `local-kafka` spec delta: replace the host endpoint requirement with access from containers only, and make the Purpose of the main spec neutral.
- [x] 7.2 Bring `api-gateway/README.md`, `parser-service/README.md`, and `ui/README.md` in line with the central stack, and state in `docs/HOMEBUDDY_IDENTITY_MIGRATION.md` that it applies to the earlier standalone stack only.
