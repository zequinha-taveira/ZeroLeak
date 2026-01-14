use axum::{
    body::Body,
    http::{Request, StatusCode},
    middleware::Next,
    response::Response,
    extract::{State, ConnectInfo},
};
use dashmap::DashMap;
use governor::{Quota, RateLimiter, state::NotKeyed};
use std::net::{IpAddr, SocketAddr};
use std::sync::Arc;
use std::num::NonZeroU32;

pub struct RateLimitState {
    limiters: DashMap<IpAddr, Arc<RateLimiter<NotKeyed, governor::state::InMemoryState, governor::clock::DefaultClock>>>,
}

impl RateLimitState {
    pub fn new() -> Self {
        Self {
            limiters: DashMap::new(),
        }
    }
}

pub async fn rate_limit_middleware(
    State(state): State<Arc<RateLimitState>>,
    ConnectInfo(addr): ConnectInfo<SocketAddr>,
    req: Request<Body>,
    next: Next,
) -> Result<Response, StatusCode> {
    let client_ip = addr.ip();

    let limiter = state.limiters.entry(client_ip).or_insert_with(|| {
        // 5 requests per second, burst of 10
        let quota = Quota::per_second(NonZeroU32::new(5).unwrap())
            .allow_burst(NonZeroU32::new(10).unwrap());
        Arc::new(RateLimiter::direct(quota))
    });

    if limiter.check().is_ok() {
        Ok(next.run(req).await)
    } else {
        Err(StatusCode::TOO_MANY_REQUESTS)
    }
}
