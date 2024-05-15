use std::{error::Error, fmt::Display, net::SocketAddr};

use serde_json::json;

use crate::{
    leo_bridge::{LeoBridge, LeoBridgeRequestCall, LeoBridgeUpgraded},
    LeoBridgeRequest,
};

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

#[derive(Debug)]
pub struct LeoError {
    err: Box<dyn Error>,
    msg: String,
}

impl Display for LeoError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}: {}", self.err, self.msg)
    }
}

impl Error for LeoError {}

pub struct Leo {
    bridge: LeoBridge,
    bridge_pool: Vec<LeoBridgeUpgraded>,
}

impl Leo {
    pub fn new<Addr: core::convert::Into<SocketAddr>>(
        bridge_addr: Addr,
    ) -> Result<Self, LeoNewError> {
        Ok(Leo {
            bridge: LeoBridge::new(bridge_addr).map_err(|err| LeoNewError {
                err: Box::new(err),
                msg: "init failed".to_string(),
            })?,
            bridge_pool: vec![],
        })
    }

    pub fn set_home_cmd(&mut self) -> Result<(), LeoError> {
        self.bridge
            .request(LeoBridgeRequest {
                ty: "call".to_string(),
                call: Some(LeoBridgeRequestCall {
                    path: "SetHOMECmd".to_string(),
                    params: vec![],
                }),
                ..Default::default()
            })
            .map_err(|err| LeoError {
                err: Box::new(err),
                msg: "bridge call failed".to_string(),
            })
            .and_then(|res| {
                if res.status == "ok" {
                    Ok(())
                } else {
                    Err(LeoError {
                        err: Box::new(std::io::Error::new(std::io::ErrorKind::Other, "")),
                        msg: res.msg.unwrap_or_default(),
                    })
                }
            })
    }

    pub fn set_ptp_cmd(&mut self, x: i32, y: i32, z: i32, r: i32) -> Result<(), LeoError> {
        self.bridge
            .request(LeoBridgeRequest {
                ty: "call".to_string(),
                call: Some(LeoBridgeRequestCall {
                    path: "SetHOMECmd".to_string(),
                    params: vec![json!(x), json!(y), json!(z), json!(r)],
                }),
                ..Default::default()
            })
            .map_err(|err| LeoError {
                err: Box::new(err),
                msg: "bridge call failed".to_string(),
            })
            .and_then(|res| {
                if res.status == "ok" {
                    Ok(())
                } else {
                    Err(LeoError {
                        err: Box::new(std::io::Error::new(std::io::ErrorKind::Other, "")),
                        msg: res.msg.unwrap_or_default(),
                    })
                }
            })
    }
}
