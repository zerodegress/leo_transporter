use clap::Parser;
use include_dir::{include_dir, Dir};
use log::info;

mod actor;
mod cli;
mod msg;
mod server;

pub const ROS_DIR: Dir = include_dir!("$CARGO_MANIFEST_DIR/ros");

#[actix_web::main]
async fn main() -> std::io::Result<()> {
    env_logger::init();
    rosrust::init("leorust_server");
    let cli = cli::Cli::parse();
    server::run(server::Options {
        msg_path: cli.msg_path.to_owned(),
        port: cli.port,
    })
    .await
}
