# Spec Delta

## REMOVED Requirements

### Requirement: Kafka is reachable from containers and the host
**Reason**: The central stack publishes no infrastructure port (root capability `homebuddy-stack`), so Kafka has no host listener.
**Migration**: Run Kafka tools inside the broker container, for example `docker exec finanzbuddy-kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:9092 --list`.

## ADDED Requirements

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
