use std::path::PathBuf;

use clap::Parser;

#[derive(Parser)]
#[command(version, about, long_about = None)]
pub struct Cli {
    #[arg(long, value_name = "MSGPATH")]
    pub msg_path: Option<PathBuf>,
    #[arg(short, long, value_name = "PORT")]
    pub port: Option<u16>,
}
