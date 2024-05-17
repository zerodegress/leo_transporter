use std::{
    net::{IpAddr, Ipv4Addr, SocketAddr},
    sync::Mutex,
};

use leo_drive::data::{Quaternion, Transform, Translation};
use serde_json::json;

#[actix_web::get("/api/map")]
async fn web_map(data: actix_web::web::Data<Mutex<WebMap>>) -> impl actix_web::Responder {
    serde_json::to_string(&data.lock().unwrap().0).unwrap()
}

#[actix_web::get("/api/base_link")]
async fn web_base_link(data: actix_web::web::Data<Mutex<WebMap>>) -> impl actix_web::Responder {
    serde_json::to_string(&data.lock().unwrap().1).unwrap()
}

#[actix_web::get("/web")]
async fn web_html() -> impl actix_web::Responder {
    actix_web::HttpResponse::Ok()
        .content_type("text/html; charset=UTF-8")
        .body(include_str!("./web/index.html"))
}

#[actix_web::get("/index.js")]
async fn web_js() -> impl actix_web::Responder {
    actix_web::HttpResponse::Ok()
        .content_type("text/javascript; charset=UTF-8")
        .body(include_str!("./web/index.js"))
}

fn lookup_transform(
    target: &str,
    source: &str,
    trans: &[(String, String, Transform)],
) -> Option<Transform> {
    todo!()
}

pub struct WebMap(pub serde_json::Value, pub ([f32; 3], [f32; 4]));

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let app_data = actix_web::web::Data::new(Mutex::new(WebMap(
        json!({"data": [100], "header":{"frame_id":"map","seq":0,"stamp":{"nsecs":544562943,"secs":1715756513}},"info":{"height":1,"map_load_time":{"nsecs":0,"secs":0},"origin":{"orientation":{"w":1.0,"x":0.0,"y":0.0,"z":0.0},"position":{"x":-1.0,"y":-15.4,"z":0.0}},"resolution":0.05000000074505806,"width":1}}),
        ([0.; 3], [0.; 4]),
    )));
    let handle = {
        let mut leo = leo_drive::Leo::new(SocketAddr::new(
            IpAddr::V4(Ipv4Addr::new(127, 0, 0, 1)),
            5678,
        ))
        .await?;
        let app_data = app_data.clone();
        leo.subscribe(
            "/map",
            Box::new(move |m| {
                println!("update1");
                app_data.lock().unwrap().0 = m.clone();
            }),
        )
        .await
    }?;

    let (process_tx, process_rx) = std::sync::mpsc::channel::<(String, String, Transform)>();
    let handle_process_tf = {
        let app_data = app_data.clone();
        let process_rx = process_rx;
        tokio::spawn(async move {
            let mut map_to_odom_combined = Transform::default();
            let mut odom_combined_to_base_footprint = Transform::default();
            let mut base_footprint_to_base_link = Transform::default();
            while let Ok((target, source, trans)) = process_rx.recv() {
                if source != target {
                    println!("{}->{}", source, target);
                }
                if target == "odom_combined" && source == "map" {
                    map_to_odom_combined = trans;
                } else if target == "base_footprint" && source == "odom_combined" {
                    odom_combined_to_base_footprint = trans;
                } else if source == "base_link" && target == "base_footprint" {
                    base_footprint_to_base_link = Transform {
                        translation: Translation {
                            x: -trans.translation.x,
                            y: -trans.translation.y,
                            z: -trans.translation.z,
                        },
                        rotation: trans.rotation,
                    };
                }
                let map_to_base_link = Transform {
                    translation: Translation {
                        x: map_to_odom_combined.translation.x
                            + odom_combined_to_base_footprint.translation.x
                            + base_footprint_to_base_link.translation.x,
                        y: map_to_odom_combined.translation.y
                            + odom_combined_to_base_footprint.translation.y
                            + base_footprint_to_base_link.translation.y,
                        z: map_to_odom_combined.translation.z
                            + odom_combined_to_base_footprint.translation.z
                            + base_footprint_to_base_link.translation.z,
                    },
                    rotation: Quaternion::default(),
                };
                app_data.lock().unwrap().1 = (
                    [
                        map_to_base_link.translation.x,
                        map_to_base_link.translation.y,
                        map_to_base_link.translation.z,
                    ],
                    [0.; 4],
                );
            }
        })
    };

    let handle2 = {
        let process_tx = process_tx.clone();
        let mut leo = leo_drive::Leo::new(SocketAddr::new(
            IpAddr::V4(Ipv4Addr::new(127, 0, 0, 1)),
            5678,
        ))
        .await?;
        leo.subscribe(
            "/tf",
            Box::new(move |m| {
                let ntrans: Vec<serde_json::Value> = serde_json::from_value(m.clone()).unwrap();
                for ntran in ntrans {
                    let source: String =
                        serde_json::from_value(ntran["header"]["frame_id"].clone()).unwrap();
                    let target: String =
                        serde_json::from_value(ntran["child_frame_id"].clone()).unwrap();
                    let ntran: Transform =
                        serde_json::from_value(ntran["transform"].clone()).unwrap();
                    let _ = process_tx.send((target, source, ntran));
                }
            }),
        )
        .await
    }?;

    let handle3 = {
        let mut leo = leo_drive::Leo::new(SocketAddr::new(
            IpAddr::V4(Ipv4Addr::new(127, 0, 0, 1)),
            5678,
        ))
        .await?;
        leo.subscribe(
            "/tf_static",
            Box::new(move |m| {
                let ntrans: Vec<serde_json::Value> = serde_json::from_value(m.clone()).unwrap();
                for ntran in ntrans {
                    let source: String =
                        serde_json::from_value(ntran["header"]["frame_id"].clone()).unwrap();
                    let target: String =
                        serde_json::from_value(ntran["child_frame_id"].clone()).unwrap();
                    let ntran: Transform =
                        serde_json::from_value(ntran["transform"].clone()).unwrap();
                    let _ = process_tx.send((source, target, ntran));
                }
            }),
        )
        .await
    }?;

    {
        actix_web::HttpServer::new(move || {
            actix_web::App::new()
                .app_data(app_data.clone())
                .service(web_html)
                .service(web_js)
                .service(web_map)
                .service(web_base_link)
        })
        .bind(("0.0.0.0", 8080))
        .unwrap()
        .run()
        .await
        .unwrap();
    }
    handle.abort();
    handle2.abort();
    handle3.abort();
    handle_process_tf.abort();
    Ok(())
}
