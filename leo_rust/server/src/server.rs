use std::path::PathBuf;

mod services;

pub struct Options {
    pub msg_path: Option<PathBuf>,
    pub port: Option<u16>,
}

pub struct MsgPath(pub PathBuf);

pub async fn run(options: impl Into<Options>) -> std::io::Result<()> {
    let options: Options = options.into();
    actix_web::HttpServer::new(move || {
        actix_web::App::new()
            .app_data(MsgPath(
                options.msg_path.to_owned().unwrap_or(PathBuf::from(".")),
            ))
            .configure(services::config_services)
    })
    .bind(("0.0.0.0", options.port.unwrap_or(5679)))?
    .run()
    .await
}
