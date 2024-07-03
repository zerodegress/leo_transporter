use actix_web::{
    web::{self, ServiceConfig},
    HttpResponse, Responder,
};
use rosrust::msg::std_msgs::Header;
use rosrust::RawMessage;
use serde::{Deserialize, Serialize};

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
pub async fn ros_publish(item: web::Json<RosPublishInput>) -> impl Responder {
    match rosrust::publish::<RawMessage>(&item.path, 100) {
        Err(err) => HttpResponse::Ok().json(RosPublishOutput::Err {
            msg: err.to_string(),
        }),
        Ok(publisher) => {
            // DynamicMsg::new(message_type, message_definition)
            // publisher.send(DynamicMsg::new(message_type, message_definition))
            // publisher.send(item.msg);
            HttpResponse::Ok().json(RosPublishOutput::Ok {
                result: serde_json::Value::Null,
            })
        }
    }
}

pub fn config_services(cfg: &mut ServiceConfig) {
    cfg.service(ros_publish);
}
