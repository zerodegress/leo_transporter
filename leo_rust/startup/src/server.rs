use actix_web::Responder;
use actix_web_static_files::ResourceFiles;

include!(concat!(env!("OUT_DIR"), "/generated.rs"));

// #[actix_web::post("/api/camera")]
// pub async fn camera() -> impl Responder {
//     todo!()
// }

pub async fn run_server() {
    actix_web::HttpServer::new(|| {
        let generated = generate();
        actix_web::App::new()
            // .service(camera)
            .service(ResourceFiles::new("/", generated))
    })
    .bind(("0.0.0.0", 5679))
    .unwrap()
    .run()
    .await
    .unwrap();
}
