fn main() -> std::io::Result<()> {
    println!("cargo:rerun-if-changed=ros");
    Ok(())
}
