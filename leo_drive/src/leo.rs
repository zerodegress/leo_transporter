use std::{error::Error, fmt::Display, net::SocketAddr};

use serde_json::json;

use crate::{
    leo_bridge::{LeoBridge, LeoBridgeRequestCall},
    LeoBridgeRequest,
};

#[derive(Debug)]
pub struct LeoNewError {
    err: Box<dyn Error + Send + Sync>,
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
    err: Box<dyn Error + Send + Sync>,
    msg: String,
}

impl Display for LeoError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}: {}", self.err, self.msg)
    }
}

impl Error for LeoError {}

pub struct Leo {
    addr: SocketAddr,
    bridge: LeoBridge,
}

impl Leo {
    pub fn new<Addr: core::convert::Into<SocketAddr>>(
        bridge_addr: Addr,
    ) -> Result<Self, LeoNewError> {
        let addr: SocketAddr = bridge_addr.into();
        Ok(Leo {
            addr,
            bridge: LeoBridge::new(addr).map_err(|err| LeoNewError {
                err: Box::new(err),
                msg: "init failed".to_string(),
            })?,
        })
    }

    pub fn set_home_cmd(&mut self) -> Result<(), LeoError> {
        self.bridge
            .request(LeoBridgeRequest {
                ty: "call".to_string(),
                call: Some(LeoBridgeRequestCall {
                    path: "/DobotServer/SetHOMECmd".to_string(),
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

    pub fn set_ptp_cmd(
        &mut self,
        mode: i32,
        x: i32,
        y: i32,
        z: i32,
        r: i32,
    ) -> Result<(), LeoError> {
        self.bridge
            .request(LeoBridgeRequest {
                ty: "call".to_string(),
                call: Some(LeoBridgeRequestCall {
                    path: "/DobotServer/SetPTPCmd".to_string(),
                    params: vec![json!(mode), json!(x), json!(y), json!(z), json!(r)],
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

    pub fn static_map(&mut self) -> Result<serde_json::Value, LeoError> {
        self.bridge
            .request(LeoBridgeRequest {
                ty: "call".to_string(),
                call: Some(LeoBridgeRequestCall {
                    path: "/static_map".to_string(),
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
                    Ok(res.result.unwrap()["map"].clone())
                } else {
                    Err(LeoError {
                        err: Box::new(std::io::Error::new(std::io::ErrorKind::Other, "")),
                        msg: res.msg.unwrap_or_default(),
                    })
                }
            })
    }

    pub fn subscribe(
        &mut self,
        path: impl Into<String>,
        callback: Box<dyn Fn(&serde_json::Value) + Send + Sync + 'static>,
    ) -> Result<std::thread::JoinHandle<()>, LeoError> {
        let bridge = LeoBridge::new(self.addr).map_err(|err| LeoError {
            err: Box::new(err),
            msg: "init failed".to_string(),
        })?;
        let mut bridge = bridge.upgrade().map_err(|err| LeoError {
            err: Box::new(err),
            msg: "upgrade failed".to_string(),
        })?;

        let path: String = path.into();
        bridge.subscribe(&path).map_err(|err| LeoError {
            err: Box::new(err),
            msg: "run subscribe failed".to_string(),
        })?;
        bridge.register_callback(
            path,
            Box::new(move |res| {
                callback(&res.subscription.as_ref().unwrap().data);
            }),
        );
        bridge.run_subscribe_loop().map_err(|err| LeoError {
            err: Box::new(err),
            msg: "run subscribe failed".to_string(),
        })
    }
}
