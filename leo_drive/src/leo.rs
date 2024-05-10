use std::{error::Error, fmt::Display, net::SocketAddr};

use crate::leo_bridge::{LeoBridge, LeoBridgeUpgraded};

#[derive(Debug)]
pub struct LeoNewError {
    err: Box<dyn Error>,
    msg: String,
}

impl Display for LeoNewError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}: {}", self.err, self.msg)
    }
}

impl Error for LeoNewError {}

pub enum LeoInternalBridge {
    Normal(LeoBridge),
    Upgraded(LeoBridgeUpgraded),
}

pub struct Leo {
    bridge: LeoInternalBridge,
}

impl Leo {
    pub fn new<Addr: core::convert::Into<SocketAddr>>(
        bridge_addr: Addr,
    ) -> Result<Self, LeoNewError> {
        Ok(Leo {
            bridge: LeoInternalBridge::Normal(LeoBridge::new(bridge_addr).map_err(|err| {
                LeoNewError {
                    err: Box::new(err),
                    msg: "init failed".to_string(),
                }
            })?),
        })
    }

    pub fn bridge(&self) -> &LeoInternalBridge {
        &self.bridge
    }

    pub fn bridge_mut(&mut self) -> &mut LeoInternalBridge {
        &mut self.bridge
    }
}
