use std::{
    fmt::Display,
    io::{Read, Write},
    net::{SocketAddr, TcpStream},
};

pub trait LeoBridgeProtocol {
    fn recv(&mut self) -> Result<LeoBridgeResponse, LeoBridgeError>;
    fn send(&mut self, req: LeoBridgeRequest) -> Result<(), LeoBridgeError>;
}

#[derive(Debug)]
pub struct LeoBridge {
    addr: SocketAddr,
    tcp_stream: TcpStream,
    cache: String,
}

type CallBackVec = Vec<Box<dyn Fn(&LeoBridgeResponse) + Send + Sync + 'static>>;
pub struct LeoBridgeUpgraded {
    bridge: LeoBridge,
    callbacks: CallBackVec,
    seq: i32,
}

#[derive(serde::Deserialize, serde::Serialize, Default)]
pub struct LeoBridgeResponse {
    pub status: String,
    pub result: Option<serde_json::Value>,
    pub seq: Option<i32>,
    pub msg: Option<String>,
    pub subscription: Option<LeoBridgeResponseSubscription>,
}

#[derive(serde::Deserialize, serde::Serialize, Default)]
pub struct LeoBridgeRequest {
    #[serde(rename = "type")]
    pub ty: String,
    pub seq: Option<i32>,
    pub call: Option<LeoBridgeRequestCall>,
    pub publish: Option<LeoBridgeRequestPublish>,
    pub subscribe: Option<LeoBridgeRequestSubscribe>,
}

#[derive(serde::Deserialize, serde::Serialize)]
pub struct LeoBridgeRequestCall {
    pub path: String,
    pub params: Vec<serde_json::Value>,
}

#[derive(serde::Deserialize, serde::Serialize)]
pub struct LeoBridgeRequestPublish {
    pub path: String,
    pub data: serde_json::Value,
}

#[derive(serde::Deserialize, serde::Serialize)]
pub struct LeoBridgeRequestSubscribe {
    pub path: String,
}

#[derive(serde::Deserialize, serde::Serialize)]
pub struct LeoBridgeResponseSubscription {
    pub path: String,
    pub data: serde_json::Value,
}

#[derive(Debug)]
pub enum LeoBridgeError {
    Network(String),
    Serialize(String),
    Deserialize(String),
    Decode(String),
}

#[derive(Debug)]
pub struct LeoBridgeUpgradeError {
    pub ret: LeoBridge,
    pub msg: String,
}

impl Display for LeoBridgeError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(
            f,
            "LeoBridgeError::{}",
            match self {
                Self::Network(msg) => {
                    format!("NetworkError(\"{}\")", msg)
                }
                Self::Serialize(msg) => {
                    format!("SerializeError(\"{}\")", msg)
                }
                Self::Deserialize(msg) => {
                    format!("DeserializeError(\"{}\")", msg)
                }
                Self::Decode(msg) => {
                    format!("DecodeError(\"{}\")", msg)
                }
            }
        )
    }
}

impl Display for LeoBridgeUpgradeError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "LeoBridgeUpgradeError({})", self.msg)
    }
}

impl std::error::Error for LeoBridgeError {}

impl std::error::Error for LeoBridgeUpgradeError {}

impl LeoBridge {
    pub fn new<Addr: core::convert::Into<SocketAddr>>(addr: Addr) -> Result<Self, LeoBridgeError> {
        let addr: SocketAddr = addr.into();
        let tcp_stream =
            TcpStream::connect(addr).map_err(|err| LeoBridgeError::Network(err.to_string()))?;
        Ok(Self {
            addr,
            tcp_stream,
            cache: "".to_string(),
        })
    }

    pub fn from_stream<Addr: core::convert::Into<SocketAddr>>(
        addr: Addr,
        stream: TcpStream,
    ) -> Self {
        let addr: SocketAddr = addr.into();
        Self {
            addr,
            tcp_stream: stream,
            cache: "".to_string(),
        }
    }

    pub fn addr(&self) -> SocketAddr {
        self.addr
    }

    pub fn call(
        &mut self,
        path: impl AsRef<str>,
        params: Vec<serde_json::Value>,
    ) -> Result<LeoBridgeResponse, LeoBridgeError> {
        let path = path.as_ref();
        self.request(LeoBridgeRequest {
            ty: "call".to_string(),
            call: Some(LeoBridgeRequestCall {
                path: path.to_string(),
                params,
            }),
            ..Default::default()
        })
    }

    pub fn publish(
        &mut self,
        path: impl AsRef<str>,
        data: serde_json::Value,
    ) -> Result<LeoBridgeResponse, LeoBridgeError> {
        let path = path.as_ref();
        self.request(LeoBridgeRequest {
            ty: "publish".to_string(),
            publish: Some(LeoBridgeRequestPublish {
                path: path.to_string(),
                data,
            }),
            ..Default::default()
        })
    }

    pub fn upgrade(mut self) -> Result<LeoBridgeUpgraded, LeoBridgeUpgradeError> {
        match self.request(LeoBridgeRequest {
            ty: "upgrade".to_string(),
            ..Default::default()
        }) {
            Ok(res) => {
                if res.status == "ok" {
                    Ok(LeoBridgeUpgraded {
                        bridge: self,
                        callbacks: vec![],
                        seq: 0,
                    })
                } else {
                    Err(LeoBridgeUpgradeError {
                        ret: self,
                        msg: "remote refused".to_string(),
                    })
                }
            }
            Err(err) => Err(LeoBridgeUpgradeError {
                ret: self,
                msg: err.to_string(),
            }),
        }
    }

    pub fn request(&mut self, req: LeoBridgeRequest) -> Result<LeoBridgeResponse, LeoBridgeError> {
        self.send(req)?;
        self.recv()
    }

    pub fn stream(&self) -> Result<TcpStream, LeoBridgeError> {
        self.tcp_stream
            .try_clone()
            .map_err(|err| LeoBridgeError::Network(err.to_string()))
    }
}

impl LeoBridgeProtocol for LeoBridge {
    fn recv(&mut self) -> Result<LeoBridgeResponse, LeoBridgeError> {
        let mut buf = [0u8; 1024];
        loop {
            let len = self
                .tcp_stream
                .read(&mut buf)
                .map_err(|err| LeoBridgeError::Network(err.to_string()))?;
            self.cache += String::from_utf8(buf[..len].into())
                .map_err(|err| LeoBridgeError::Decode(err.to_string()))?
                .as_str();
            if let Some((pack, rest)) = self.cache.to_owned().split_once("\n\n") {
                self.cache = rest.to_string();
                break serde_json::from_str::<LeoBridgeResponse>(pack)
                    .map_err(|err| LeoBridgeError::Deserialize(err.to_string()));
            }
        }
    }

    fn send(&mut self, req: LeoBridgeRequest) -> Result<(), LeoBridgeError> {
        self.tcp_stream
            .write_all(
                (serde_json::to_string(&req)
                    .map_err(|err| LeoBridgeError::Serialize(err.to_string()))?
                    + "\n\n")
                    .as_bytes(),
            )
            .map_err(|err| LeoBridgeError::Network(err.to_string()))
    }
}

impl LeoBridgeProtocol for LeoBridgeUpgraded {
    fn recv(&mut self) -> Result<LeoBridgeResponse, LeoBridgeError> {
        self.bridge.recv()
    }

    fn send(&mut self, req: LeoBridgeRequest) -> Result<(), LeoBridgeError> {
        self.bridge.send(req)
    }
}

impl LeoBridgeUpgraded {
    pub fn addr(&self) -> SocketAddr {
        self.bridge.addr
    }

    pub fn subscribe(&mut self, path: impl Into<String>) -> Result<(), LeoBridgeError> {
        let res = self.send(LeoBridgeRequest {
            ty: "subscribe".to_string(),
            seq: Some(self.seq),
            subscribe: Some(LeoBridgeRequestSubscribe { path: path.into() }),
            ..Default::default()
        });
        self.seq += 1;
        res
    }

    pub fn register_callback(
        &mut self,
        path: impl Into<String>,
        callback: Box<dyn Fn(&LeoBridgeResponse) + Send + Sync + 'static>,
    ) {
        let path: String = path.into();
        self.callbacks.push(Box::new(move |res| {
            if let Some(ref sub) = res.subscription {
                if sub.path == path {
                    callback(res);
                }
            }
        }))
    }

    pub fn run_subscribe_loop(&mut self) -> Result<std::thread::JoinHandle<()>, LeoBridgeError> {
        let bridge = LeoBridge {
            addr: self.addr(),
            tcp_stream: self.bridge.stream()?,
            cache: String::new(),
        };
        let mut callbacks = vec![];
        while let Some(callback) = self.callbacks.pop() {
            callbacks.push(callback);
        }
        Ok(std::thread::spawn(move || {
            let mut bridge = bridge;
            loop {
                match bridge.recv() {
                    Err(_err) => return,
                    Ok(res) => {
                        callbacks.iter().for_each(|callback| {
                            callback(&res);
                        });
                    }
                }
            }
        }))
    }
}
