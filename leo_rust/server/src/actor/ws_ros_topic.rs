use std::{
    collections::HashMap,
    io::Cursor,
    sync::Mutex,
    time::{Duration, Instant},
};

use actix::{
    fut, Actor, ActorContext, ActorFutureExt, Addr, AsyncContext, Context, ContextFutureSpawner,
    Handler, Recipient, StreamHandler, WrapFuture,
};
use actix_web_actors::ws;
use anyhow::anyhow;
use log::{info, warn};
use rosrust::{DynamicMsg, RawMessage, Subscriber};
use uuid::Uuid;

use crate::msg::{convert_message_into_json, DynamicMsgManager};

#[derive(actix::Message)]
#[rtype(result = "()")]
struct Message(serde_json::Value);

#[derive(actix::Message)]
#[rtype(result = "String")]
struct Connect {
    topic: String,
    msg: DynamicMsg,
    addr: Recipient<Message>,
}

#[derive(actix::Message)]
#[rtype(result = "()")]
struct Disconnect {
    id: String,
}

pub struct WsRosTopicClientActor {
    topic: String,
    msg: DynamicMsg,
    id: String,
    server_addr: Addr<WsRosTopicServerActor>,
    heart_beat: Instant,
}

impl WsRosTopicClientActor {
    pub fn new(
        topic: impl Into<String>,
        ty: impl Into<String>,
        server_addr: Addr<WsRosTopicServerActor>,
        dmsgman: &DynamicMsgManager,
    ) -> Result<Self, anyhow::Error> {
        Ok(Self {
            topic: topic.into() as String,
            msg: dmsgman
                .try_get(ty.into() as String)
                .map_err(|err| anyhow!("{}", err))?,
            id: "".to_string(),
            server_addr,
            heart_beat: Instant::now(),
        })
    }

    fn hb(&self, ctx: &mut ws::WebsocketContext<Self>) {
        ctx.run_interval(Duration::from_secs(5), |act, ctx| {
            if Instant::now().duration_since(act.heart_beat) > Duration::from_secs(10) {
                act.server_addr.do_send(Disconnect {
                    id: act.id.to_owned(),
                });
                ctx.stop();
                return;
            }

            ctx.ping(b"");
        });
    }
}

impl Actor for WsRosTopicClientActor {
    type Context = ws::WebsocketContext<Self>;

    fn started(&mut self, ctx: &mut Self::Context) {
        self.hb(ctx);
        let addr = ctx.address();
        self.server_addr
            .send(Connect {
                topic: self.topic.to_owned(),
                msg: self.msg.to_owned(),
                addr: addr.recipient(),
            })
            .into_actor(self)
            .then(|res, act, ctx| {
                match res {
                    Ok(res) => {
                        if res.is_empty() {
                            ctx.stop()
                        } else {
                            act.id = res
                        }
                    }
                    _ => ctx.stop(),
                }
                fut::ready(())
            })
            .wait(ctx);
    }

    fn stopping(&mut self, _ctx: &mut Self::Context) -> actix::Running {
        self.server_addr.do_send(Disconnect {
            id: self.id.to_owned(),
        });
        actix::Running::Stop
    }
}

impl Handler<Message> for WsRosTopicClientActor {
    type Result = ();

    fn handle(&mut self, msg: Message, ctx: &mut Self::Context) -> Self::Result {
        match serde_json::to_string(&msg.0) {
            Err(err) => {
                warn!("{:?}", err);
            }
            Ok(str) => {
                ctx.text(str);
            }
        }
    }
}

impl StreamHandler<Result<ws::Message, ws::ProtocolError>> for WsRosTopicClientActor {
    fn handle(&mut self, msg: Result<ws::Message, ws::ProtocolError>, ctx: &mut Self::Context) {
        match msg {
            Ok(ws::Message::Pong(_)) => {
                self.heart_beat = Instant::now();
            }
            Ok(ws::Message::Close(reason)) => {
                ctx.close(reason);
                ctx.stop();
            }
            _ => (),
        }
    }
}

#[derive(Default)]
pub struct WsRosTopicServerActor {
    client_addrs: Mutex<HashMap<String, (Recipient<Message>, Subscriber)>>,
}

impl Actor for WsRosTopicServerActor {
    type Context = Context<Self>;
}

impl Handler<Connect> for WsRosTopicServerActor {
    type Result = String;

    fn handle(&mut self, msg: Connect, _ctx: &mut Self::Context) -> Self::Result {
        let Connect {
            topic,
            msg: dmsg,
            addr,
        } = msg;
        let id = Uuid::new_v4();

        match self.client_addrs.lock() {
            Err(err) => {
                warn!("{:?}", err);
                "".to_string()
            }
            Ok(mut client_addrs) => {
                let addr_ = addr.clone();
                let sub = rosrust::subscribe(topic.as_str(), 100, move |msg: RawMessage| {
                    info!("msg coming");
                    let addr = addr_.to_owned();
                    let mut v = Cursor::new(msg.0.clone());

                    match dmsg.decode(&mut v) {
                        Err(err) => {
                            warn!("{:?}", err);
                        }
                        Ok(msg) => match convert_message_into_json(rosrust::MsgValue::Message(msg))
                        {
                            Err(err) => {
                                warn!("{:?}", err);
                            }
                            Ok(msg) => {
                                info!("msg recieved: {}", msg);
                                addr.do_send(Message(msg));
                            }
                        },
                    }
                });
                match sub {
                    Err(err) => {
                        warn!("{:?}", err);
                        "".to_string()
                    }
                    Ok(subscriber) => {
                        info!("subscriber for '{}' added", topic);
                        client_addrs.insert(id.to_string(), (addr, subscriber));
                        id.to_string()
                    }
                }
            }
        }
    }
}

impl Handler<Disconnect> for WsRosTopicServerActor {
    type Result = ();

    fn handle(&mut self, msg: Disconnect, _ctx: &mut Self::Context) -> Self::Result {
        let Disconnect { id: uuid } = msg;
        match self.client_addrs.lock() {
            Err(err) => {
                warn!("{:?}", err);
            }
            Ok(mut client_addrs) => {
                info!("subscriber removed");
                client_addrs.remove(&uuid);
            }
        }
    }
}
