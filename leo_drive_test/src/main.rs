use std::net::{IpAddr, Ipv4Addr, SocketAddr};

fn main() -> anyhow::Result<()> {
    println!("az");
    let leo = leo_drive::LeoBridge::new(SocketAddr::new(
        IpAddr::V4(Ipv4Addr::new(127, 0, 0, 1)),
        5678,
    ))?;
    let mut leo = leo.upgrade()?;
    println!("upgraded");
    leo.subscribe("/map")?;
    leo.register_callback(
        "/map",
        Box::new(|_res| {
            println!("ok");
        }),
    );
    leo.run_subscribe_loop()?.join().unwrap();
    Ok(())
}
