use clap::Parser;
use rosrust::Message;

mod cli;
mod msg;
mod server;

#[actix_web::main]
async fn main() -> std::io::Result<()> {
    rosrust::init("leorust_server");
    let cli = cli::Cli::parse();
    server::run(server::Options {
        msg_path: cli.msg_path.to_owned(),
        port: cli.port,
    })
    .await
}
