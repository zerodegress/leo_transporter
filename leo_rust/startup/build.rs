use std::{env::current_dir, process::Command};

fn main() -> std::io::Result<()> {
    println!("cargo::rerun-if-changed=../../leo_js/web/dist");
    // Command::new("pnpm")
    //     .current_dir(current_dir().unwrap().parent().unwrap().parent().unwrap())
    //     .arg("--filter=@leojs/web")
    //     .arg("run")
    //     .arg("build")
    //     .spawn()
    //     .unwrap()
    //     .wait()
    //     .unwrap();
    static_files::resource_dir("../../leo_js/web/dist").build()
}
