use actix_web::{
    web::{self, ServiceConfig},
    HttpResponse, Responder,
};
use rosrust::RawMessage;
use serde::{Deserialize, Serialize};

use crate::server::ServerDynamicMsgManager;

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
pub async fn ros_publish(
    item: web::Json<RosPublishInput>,
    dmsgman: web::Data<ServerDynamicMsgManager>,
) -> impl Responder {
    match rosrust::publish::<RawMessage>(&item.path, 100) {
        Err(err) => HttpResponse::Ok().json(RosPublishOutput::Err {
            msg: err.to_string(),
        }),
        Ok(publisher) => {
            match dmsgman
                .as_ref()
                .convert_json_into_message_value(&item.ty, item.msg.to_owned())
            {
                Ok(msg_val) => match dmsgman.create_raw_msg(&item.ty, msg_val) {
                    Ok(raw_msg) => match publisher.send(raw_msg) {
                        Ok(()) => HttpResponse::Ok().json(RosPublishOutput::Ok {
                            result: serde_json::Value::Null,
                        }),
                        Err(err) => HttpResponse::Ok().json(RosPublishOutput::Err {
                            msg: err.to_string(),
                        }),
                    },
                    Err(err) => HttpResponse::Ok().json(RosPublishOutput::Err {
                        msg: err.to_string(),
                    }),
                },
                Err(err) => HttpResponse::Ok().json(RosPublishOutput::Err {
                    msg: err.to_string(),
                }),
            }
            // DynamicMsg::new(message_type, message_definition)
            // publisher.send(DynamicMsg::new(message_type, message_definition))
            // publisher.send(item.msg);
        }
    }
}

pub fn config_services(cfg: &mut ServiceConfig) {
    cfg.service(ros_publish);
}
