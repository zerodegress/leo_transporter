use actix_web::{
    web::{self, ServiceConfig},
    Error, HttpRequest, HttpResponse, Responder,
};
use actix_web_actors::ws;
use rosrust::{RawMessage, RawMessageDescription};
use serde::{Deserialize, Serialize};

use crate::{
    actor::ws_ros_topic::WsRosTopicClientActor,
    server::{ServerDynamicMsgManager, ServerWsRosTopicServerActorAddr},
};

#[derive(Serialize, Deserialize)]
struct RosPublishInput {
    path: String,
    #[serde(rename = "type")]
    ty: String,
    msg: serde_json::Value,
}

#[derive(Serialize, Deserialize)]
#[serde(tag = "status")]
enum RosPublishOutput {
    #[serde(rename = "ok")]
    Ok { result: serde_json::Value },
    #[serde(rename = "err")]
    Err { msg: String },
}

#[actix_web::post("/api/ros/publish")]
async fn api_ros_publish(
    item: web::Json<RosPublishInput>,
    dmsgman: web::Data<ServerDynamicMsgManager>,
) -> impl Responder {
    fn error_response(err: impl std::error::Error) -> HttpResponse {
        HttpResponse::Ok().json(RosPublishOutput::Err {
            msg: err.to_string(),
        })
    }
    let dmsg = dmsgman.try_get(item.ty.as_str());
    match dmsg {
        Err(err) => error_response(err),
        Ok(dmsg) => {
            match dmsgman
                .as_ref()
                .convert_json_into_message_value(&item.ty, item.msg.to_owned())
            {
                Err(err) => error_response(err),
                Ok(msg_val) => {
                    match rosrust::publish::<RawMessage>(
                        &item.path,
                        100,
                        // RawMessageDescription {
                        //     msg_definition: dmsg.msg().source().to_string(),
                        //     md5sum: {
                        //         let src = dmsg.msg().source();
                        //         format!("{:x}", md5::compute(src))
                        //     },
                        //     msg_type: item.ty.to_owned(),
                        // },
                    ) {
                        Err(err) => error_response(err),
                        Ok(publisher) => match dmsgman.create_raw_msg(&item.ty, msg_val) {
                            Err(err) => error_response(err),
                            Ok(raw_msg) => match publisher.send(raw_msg) {
                                Err(err) => error_response(err),
                                Ok(()) => HttpResponse::Ok().json(RosPublishOutput::Ok {
                                    result: serde_json::Value::Null,
                                }),
                            },
                        },
                    }
                }
            }
        }
    }
}

#[derive(Deserialize)]
pub struct WsRosTopicQuery {
    #[serde(rename = "type")]
    ty: String,
}

#[actix_web::get("/ws/ros/topic/{topic}")]
async fn ws_ros_topic(
    query: web::Query<WsRosTopicQuery>,
    req: HttpRequest,
    stream: web::Payload,
    topic: web::Path<String>,
    server_actor: web::Data<ServerWsRosTopicServerActorAddr>,
    dmsgman: web::Data<ServerDynamicMsgManager>,
) -> Result<HttpResponse, Error> {
    ws::start(
        WsRosTopicClientActor::new(
            topic.into_inner(),
            query.ty.to_owned(),
            server_actor.0.clone(),
            dmsgman.as_ref(),
        )
        .map_err(actix_web::error::ErrorBadGateway)?,
        &req,
        stream,
    )
}

pub fn config_services(cfg: &mut ServiceConfig) {
    cfg.service(api_ros_publish).service(ws_ros_topic);
}
