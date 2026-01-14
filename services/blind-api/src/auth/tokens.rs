use rsa::{RsaPrivateKey, RsaPublicKey, pkcs8::{EncodePrivateKey, DecodePrivateKey}, traits::{PublicKeyParts, PrivateKeyParts}};
use sha2::{Sha256, Digest};
use sqlx::PgPool;
use crate::error::ApiError;

pub struct TokenManager {
    private_key: RsaPrivateKey,
    public_key: RsaPublicKey,
}

impl TokenManager {
    pub async fn new(pool: &PgPool) -> Result<Self, anyhow::Error> {
        // Try to load existing key from DB
        let row: Option<(String,)> = sqlx::query_as("SELECT key_data FROM server_keys WHERE key_id = 'usage_token_v1'")
            .fetch_optional(pool)
            .await?;

        if let Some((pem,)) = row {
            let private_key = RsaPrivateKey::from_pkcs8_pem(&pem)?;
            let public_key = RsaPublicKey::from(&private_key);
            return Ok(Self { private_key, public_key });
        }

        // Generate new key if not found
        let mut rng = rand::thread_rng();
        let private_key = RsaPrivateKey::new(&mut rng, 2048)?;
        let public_key = RsaPublicKey::from(&private_key);

        let pem = private_key.to_pkcs8_pem(rsa::pkcs8::LineEnding::LF)?.to_string();
        sqlx::query("INSERT INTO server_keys (key_id, key_data) VALUES ('usage_token_v1', $1)")
            .bind(pem)
            .execute(pool)
            .await?;

        Ok(Self { private_key, public_key })
    }

    /// Sign a blinded message
    /// 
    /// The client blinds the message m -> m' using the public key.
    /// The server signs s' = (m')^d mod n.
    pub fn sign_blinded(&self, blinded_message: &[u8]) -> Result<Vec<u8>, ApiError> {
        // In RSA blind signatures, the "signing" is just a modular exponentiation
        // with the private exponent. The RSA crate's sign method expects a digest,
        // but for blind signatures, we operate on the blinded buffer directly.
        
        let n = self.private_key.n();
        let d = self.private_key.d();
        
        let m = rsa::BigUint::from_bytes_be(blinded_message);
        if m >= *n {
            return Err(ApiError::BadRequest("Blinded message too large".to_string()));
        }

        let s = m.modpow(d, n);
        Ok(s.to_bytes_be())
    }

    /// Verify and burn an unblinded token
    pub async fn verify_and_burn(&self, pool: &PgPool, message: &[u8], signature: &[u8]) -> Result<(), ApiError> {
        // 1. Verify RSA signature
        // s^e mod n should be equal to the hash of the message (if using padded blind sigs)
        // For simplicity in this ZK-like flow, we'll assume the message itself was signed.
        
        let n = self.public_key.n();
        let e = self.public_key.e();
        
        let s = rsa::BigUint::from_bytes_be(signature);
        let m_recovered = s.modpow(e, n);
        
        let m_original = rsa::BigUint::from_bytes_be(message);
        
        if m_recovered != m_original {
            return Err(ApiError::Forbidden("Invalid usage token signature".to_string()));
        }

        // 2. Prevent double spending
        let mut hasher = Sha256::new();
        hasher.update(message);
        let hash = hex::encode(hasher.finalize());

        let result = sqlx::query("INSERT INTO spent_tokens (token_hash) VALUES ($1) ON CONFLICT DO NOTHING")
            .bind(hash)
            .execute(pool)
            .await
            .map_err(|e| ApiError::Internal(e.into()))?;

        if result.rows_affected() == 0 {
            return Err(ApiError::Forbidden("Token already spent".to_string()));
        }

        Ok(())
    }

    pub fn public_key_der(&self) -> Result<Vec<u8>, anyhow::Error> {
        use rsa::pkcs8::EncodePublicKey;
        Ok(self.public_key.to_public_key_der()?.to_vec())
    }

    pub fn public_key_n(&self) -> &rsa::BigUint {
        self.public_key.n()
    }

    pub fn public_key_e(&self) -> &rsa::BigUint {
        self.public_key.e()
    }
}
