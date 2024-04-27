use std::{
    fmt::Display,
    io::{Read, Write},
    net::{SocketAddr, TcpStream},
};

pub struct LeoBridge {
    addr: SocketAddr,
    tcp_stream: TcpStream,
}

#[derive(serde::Deserialize, serde::Serialize)]
pub struct LeoBridgeResponse {
    status: String,
    result: Option<String>,
    msg: Option<String>,
}

#[derive(serde::Deserialize, serde::Serialize)]
pub struct LeoBridgeRequest {
    #[serde(rename = "type")]
    pub ty: String,
    pub call: Option<LeoBridgeRequestCall>,
    pub publish: Option<LeoBridgeRequestPublish>,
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

#[derive(Debug)]
pub enum LeoBridgeError {
    Network(String),
    Serialize(String),
    Deserialize(String),
    Decode(String),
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

impl std::error::Error for LeoBridgeError {}

impl LeoBridge {
    pub fn new(addr: impl Into<SocketAddr>) -> Result<Self, LeoBridgeError> {
        let addr: SocketAddr = addr.into();
        let tcp_stream =
            TcpStream::connect(addr).map_err(|err| LeoBridgeError::Network(err.to_string()))?;
        Ok(Self { addr, tcp_stream })
    }

    pub fn call(
        &mut self,
        path: impl AsRef<str>,
        params: Vec<serde_json::Value>,
    ) -> Result<LeoBridgeResponse, LeoBridgeError> {
        let path = path.as_ref();
        self.tcp_stream
            .write_all(
                (serde_json::to_string(&LeoBridgeRequest {
                    ty: "call".to_string(),
                    call: Some(LeoBridgeRequestCall {
                        path: path.to_string(),
                        params,
                    }),
                    publish: None,
                })
                .map_err(|err| LeoBridgeError::Serialize(err.to_string()))?
                    + "\n\n")
                    .as_bytes(),
            )
            .map_err(|err| LeoBridgeError::Network(err.to_string()))?;
        {
            let mut cache = "".to_string();
            loop {
                let mut buf = [0u8; 1024];
                let count = self
                    .tcp_stream
                    .read(&mut buf)
                    .map_err(|err| LeoBridgeError::Network(err.to_string()))?;
                if count == 0 {
                    return Err(LeoBridgeError::Network("Unexpected EOF".to_string()));
                }
                cache += String::from_utf8(buf[..count].to_vec())
                    .map_err(|err| LeoBridgeError::Decode(err.to_string()))?
                    .as_str();
                if cache.ends_with("\n\n") {
                    break serde_json::from_str(cache.trim_end())
                        .map_err(|err| LeoBridgeError::Deserialize(err.to_string()));
                }
            }
        }
    }

    pub fn publish(
        &mut self,
        path: impl AsRef<str>,
        data: serde_json::Value,
    ) -> Result<LeoBridgeResponse, LeoBridgeError> {
        let path = path.as_ref();
        self.tcp_stream
            .write_all(
                (serde_json::to_string(&LeoBridgeRequest {
                    ty: "publish".to_string(),
                    call: None,
                    publish: Some(LeoBridgeRequestPublish {
                        path: path.to_string(),
                        data,
                    }),
                })
                .map_err(|err| LeoBridgeError::Serialize(err.to_string()))?
                    + "\n\n")
                    .as_bytes(),
            )
            .map_err(|err| LeoBridgeError::Network(err.to_string()))?;
        {
            let mut cache = "".to_string();
            loop {
                let mut buf = [0u8; 1024];
                let count = self
                    .tcp_stream
                    .read(&mut buf)
                    .map_err(|err| LeoBridgeError::Network(err.to_string()))?;
                if count == 0 {
                    return Err(LeoBridgeError::Network("Unexpected EOF".to_string()));
                }
                cache += String::from_utf8(buf[..count].to_vec())
                    .map_err(|err| LeoBridgeError::Decode(err.to_string()))?
                    .as_str();
                if cache.ends_with("\n\n") {
                    break serde_json::from_str(cache.trim_end())
                        .map_err(|err| LeoBridgeError::Deserialize(err.to_string()));
                }
            }
        }
    }
}
