use std::{
    net::{IpAddr, Ipv4Addr, SocketAddr},
    sync::Mutex,
};

use serde_json::json;

#[actix_web::get("/api/map")]
async fn web_map(data: actix_web::web::Data<Mutex<WebMap>>) -> impl actix_web::Responder {
    serde_json::to_string(&data.lock().unwrap().0).unwrap()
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

pub struct WebMap(pub serde_json::Value);

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let mut leo = leo_drive::Leo::new(SocketAddr::new(
        IpAddr::V4(Ipv4Addr::new(127, 0, 0, 1)),
        5678,
    ))?;
    let app_data = actix_web::web::Data::new(Mutex::new(WebMap(
        json!({"data": [100], "header":{"frame_id":"map","seq":0,"stamp":{"nsecs":544562943,"secs":1715756513}},"info":{"height":1,"map_load_time":{"nsecs":0,"secs":0},"origin":{"orientation":{"w":1.0,"x":0.0,"y":0.0,"z":0.0},"position":{"x":-1.0,"y":-15.4,"z":0.0}},"resolution":0.05000000074505806,"width":1}}),
    )));
    let handle = {
        leo.subscribe(
            "/map",
            Box::new(|m| {
                println!("az");
            }),
        )
        .unwrap()
    };
    handle.join().unwrap();
    return Ok(());

    // leo.set_ptp_cmd(0, 200, 0, 100, 0)?;
    // leo.set_home_cmd()?;
    println!(
        "{}",
        serde_json::to_string(&leo.static_map().unwrap()).unwrap()
    );
    app_data.lock().unwrap().0 = leo.static_map().unwrap();
    // return Ok(());
    // let handle = {
    //     let app_data = app_data.clone();
    //     tokio::spawn(async move {
    //         loop {
    //             if let Ok(res) = leo.static_map() {
    //                 println!("az");
    //                 tokio::time::sleep(Duration::from_secs(1)).await;
    //                 app_data.lock().unwrap().0 = res;
    //             }
    //         }
    //     })
    // };

    {
        actix_web::HttpServer::new(move || {
            actix_web::App::new()
                .app_data(app_data.clone())
                .service(web_html)
                .service(web_js)
                .service(web_map)
        })
        .bind(("0.0.0.0", 8080))
        .unwrap()
        .run()
        .await
        .unwrap();
    }
    Ok(())
}
