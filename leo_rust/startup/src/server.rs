use actix_web::{web, Error, HttpRequest, HttpResponse, Responder};
use actix_web_static_files::ResourceFiles;

mod ws_proxy;

include!(concat!(env!("OUT_DIR"), "/generated.rs"));

#[actix_web::get("/ws")]
async fn ws(req: HttpRequest, stream: web::Payload) -> Result<HttpResponse, Error> {
    ws_proxy::start(&req, "ws://127.0.0.1:9090".to_string(), stream).await
}

#[actix_web::get("/simple_test")]
async fn simple_test() -> impl Responder {
    "simple test"
}

pub async fn run_server() {
    actix_web::HttpServer::new(|| {
        let generated = generate();
        actix_web::App::new()
            .service(ws)
            .service(simple_test)
            .service(ResourceFiles::new("/", generated))
    })
    .bind(("0.0.0.0", 5679))
    .unwrap()
    .run()
    .await
    .unwrap();
}
