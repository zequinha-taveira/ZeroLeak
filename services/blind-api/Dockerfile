# Build stage
FROM rust:1.75-slim-bookworm AS builder

WORKDIR /app

# Install dependencies
RUN apt-get update && apt-get install -y \
    pkg-config \
    libssl-dev \
    && rm -rf /var/lib/apt/lists/*

# Copy manifests
COPY Cargo.toml Cargo.lock ./
COPY services/blind-api/Cargo.toml ./services/blind-api/

# Create dummy source for dependency caching
RUN mkdir -p services/blind-api/src && \
    echo "fn main() {}" > services/blind-api/src/main.rs

# Build dependencies only
RUN cargo build --release --package blind-api

# Copy actual source
COPY services/blind-api/src ./services/blind-api/src

# Build the real binary
RUN touch services/blind-api/src/main.rs && \
    cargo build --release --package blind-api

# Runtime stage
FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=builder /app/target/release/blind-api .

# Non-root user for security
RUN useradd -r -s /bin/false zeroleak
USER zeroleak

EXPOSE 3000

ENV RUST_LOG=info

CMD ["./blind-api"]
