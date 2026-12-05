# Local Kafka Specification

## Purpose

Defines the local Kafka broker environment used by the Compose stack and its connectivity contract.

## Requirements

### Requirement: Local Kafka runs without ZooKeeper
The local Compose environment SHALL provide a single-node Kafka broker using KRaft metadata management and SHALL NOT require a ZooKeeper service.

#### Scenario: Start the local messaging infrastructure
- **WHEN** a developer starts the Kafka service through Docker Compose
- **THEN** the broker starts in KRaft mode without a ZooKeeper container

### Requirement: Application startup waits for Kafka readiness
The Compose environment SHALL report Kafka healthy only after it accepts Kafka protocol requests, and application services that depend on Kafka SHALL wait for that healthy state before starting.

#### Scenario: Kafka is still initializing
- **WHEN** Docker Compose starts the stack and the Kafka broker has not yet become ready
- **THEN** Kafka-dependent application services remain waiting rather than starting against an unavailable broker

#### Scenario: Kafka becomes ready
- **WHEN** the broker begins accepting Kafka protocol requests
- **THEN** Kafka is marked healthy and Kafka-dependent application services may start

### Requirement: Kafka is reachable from containers only
The Kafka broker SHALL advertise one client endpoint, `kafka:9092`, on `finanzbuddy-backend`, and SHALL NOT advertise or publish a host endpoint. Kafka tools used in development SHALL run inside the broker container or in a container on that network.

#### Scenario: Containerized services connect to Kafka
- **WHEN** the API Gateway or parser-service connects using `kafka:9092`
- **THEN** it can produce or consume Kafka records over `finanzbuddy-backend`

#### Scenario: A developer inspects the broker
- **WHEN** a developer runs `kafka-topics.sh --bootstrap-server localhost:9092 --list` inside `finanzbuddy-kafka`
- **THEN** the topics are listed

#### Scenario: A host client has no endpoint
- **WHEN** a Kafka client on the host connects to `localhost:29092`
- **THEN** the connection is refused

## Related implementation and history

- Documentation: [deployment and Kafka map](../../../docs/README.md#subsystem-map), [architecture](../../../docs/ARCHITECTURE.md)
- Implementation: [`docker-compose.yml`](../../../docker-compose.yml), [`KafkaConfig.java`](../../../parser-service/src/main/java/com/finanzbuddy/parser/config/KafkaConfig.java)
- History: [Compose Kafka migration](../../changes/archive/2026-09-30-migrate-compose-kafka-to-apache-kafka/), [central stack](../../changes/archive/2026-12-05-adopt-finanz-central-stack/)
