# ZeroLeak Privacy

> **Blind-by-design encrypted storage** — The server never sees your data.

ZeroLeak is a self-hosted privacy tool where all encryption happens client-side. The server only stores encrypted blobs and cannot access your content, even if compromised.

## 🔒 Security Model

| Threat | Protection |
|--------|------------|
| Server breach | All data encrypted client-side with XChaCha20-Poly1305 |
| Database theft | Keys never leave the browser — only ciphertext is stored |
| Traffic analysis | Padding & fake requests (planned) |
| Key compromise | Argon2id with configurable memory-hard parameters |

## 🚀 Quick Start (Self-Hosted)

```bash
# Clone and configure
git clone https://github.com/yourusername/zeroleak.git
cd zeroleak
cp .env.example .env
# Edit .env with your settings

# Start infrastructure
docker compose up -d

# Build crypto WASM
pnpm install
pnpm crypto:build
```

## 📁 Project Structure

```
ZeroLeak/
├── packages/
│   ├── crypto-wasm/     # Rust → WASM crypto (XChaCha20, BLAKE3, Argon2id)
│   └── crypto-ts/       # TypeScript bindings
├── services/
│   ├── blind-api/       # Rust API (handles encrypted blobs)
│   └── crypto-service/  # ZK proof validation (future)
├── infra/
│   ├── docker/          # PostgreSQL config
│   └── traefik/         # Reverse proxy with anonymous logging
└── docker-compose.yml
```

## 🔧 Development

**Prerequisites:**
- Node.js 20+
- Rust 1.75+
- wasm-pack
- Docker & Docker Compose

```bash
# Install dependencies
pnpm install

# Build WASM crypto
cd packages/crypto-wasm
wasm-pack build --target web --out-dir ../crypto-ts/wasm

# Run Rust tests
cargo test --workspace

# Start dev stack
docker compose up -d traefik postgres
```

## 🛡️ Cryptographic Primitives

| Primitive | Library | Purpose |
|-----------|---------|---------|
| XChaCha20-Poly1305 | chacha20poly1305 | Authenticated encryption |
| BLAKE3 | blake3 | Fast hashing & integrity |
| Argon2id | argon2 | Memory-hard key derivation |

## 📅 Roadmap

- [x] **Phase 1**: Monorepo, WASM crypto, Docker infra
- [ ] **Phase 2**: Blob API, Encrypted Search (SSE)
- [ ] **Phase 3**: UI dashboard, Zero-knowledge sharing
- [ ] **Phase 4**: CDN, Tokens, Security audit

## 📄 License

MIT
