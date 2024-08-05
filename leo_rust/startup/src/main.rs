use std::{
    fs,
    process::{Command, Stdio},
};

use clap::{Parser, Subcommand};

use nalgebra::{Quaternion, Rotation3, Unit};

mod msgs;
mod server;

#[derive(Parser)]
struct Cli {
    #[command(subcommand)]
    subcommand: SubCommand,
}

#[derive(Subcommand)]
enum SubCommand {
    Gmapping,
    Navigation,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    env_logger::init();
    let cli = Cli::parse();

    match cli.subcommand {
        SubCommand::Gmapping => {
            let mut child = Command::new("roslaunch")
                .arg("./launch/gmapping_imu.launch")
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .stdin(Stdio::null())
                .spawn()?;
            let ros = roslibrust::ClientHandle::new("ws://127.0.0.1:9090").await?;
            let sub = ros
                .subscribe::<msgs::geometry_msgs::Pose>("/robot_pose")
                .await?;
            ctrlc::set_handler(|| {}).unwrap();
            let (stop_tx, stop_rx) = tokio::sync::broadcast::channel::<()>(1);
            {
                let mut stop_rx_ = stop_rx.resubscribe();
                tokio::spawn(async move {
                    println!("started map saver");
                    loop {
                        let rosrun = tokio::process::Command::new("rosrun")
                            .arg("map_server")
                            .arg("map_saver")
                            .arg("-f")
                            .arg(".map")
                            .stdout(Stdio::null())
                            .stderr(Stdio::null())
                            .stdin(Stdio::null())
                            .spawn();
                        if rosrun.is_err() {
                            println!("rosrun failed, exit");
                            println!("{:?}", rosrun);
                            break;
                        }
                        let mut rosrun = rosrun.unwrap();

                        tokio::select! {
                            res = rosrun.wait() => {
                                if res.is_err() {
                                    println!("save failed")
                                }
                            }
                            _ = stop_rx_.recv() => {
                                println!("exited");
                                break;
                            }
                        }
                    }
                });
                let mut stop_rx = stop_rx.resubscribe();
                tokio::spawn(async move {
                    loop {
                        tokio::select! {
                            pose = sub.most_recent() => {
                                let (x, y, a) = {
                                    let rotation: Rotation3<f64> = Unit::from_quaternion(Quaternion::new(
                                        pose.orientation.w,
                                        pose.orientation.x,
                                        pose.orientation.y,
                                        pose.orientation.z,
                                    ))
                                    .into();
                                    (pose.position.x, pose.position.y, rotation.euler_angles().2)
                                };

                                fs::write(".last-pos", format!("{},{},{}", x, y, a).as_bytes()).unwrap();
                            }
                            _ = stop_rx.recv() => {
                                break;
                            }
                        }
                    }
                });
            }
            tokio::spawn(async move {
                server::run_server().await;
            });
            child.wait().unwrap();
            println!("stop");
            stop_tx.send(())?;
        }
        SubCommand::Navigation => {
            let last_pose = fs::read_to_string(".last-pos")?;
            let last_pose: Vec<_> = last_pose.split(',').collect();
            println!("{:?}", last_pose);
            let mut child = Command::new("roslaunch")
                .arg("./launch/navigation_imu_2.launch")
                .arg(format!("initial_pose_x:={}", last_pose[0]))
                .arg(format!("initial_pose_y:={}", last_pose[1]))
                .arg(format!("initial_pose_a:={}", last_pose[2]))
                .arg(format!(
                    "map_file:={}/.map.yaml",
                    std::env::current_dir()?.to_string_lossy()
                ))
                // .stdout(Stdio::null())
                .stdin(Stdio::null())
                .spawn()?;

            tokio::spawn(async {
                let ros = roslibrust::ClientHandle::new("ws://127.0.0.1:9090")
                    .await
                    .expect("create ros failed");
                let sub = ros
                    .subscribe::<msgs::geometry_msgs::Pose>("/robot_pose")
                    .await
                    .expect("subscribe failed");
                loop {
                    let pose = sub.most_recent().await;

                    let (x, y, a) = {
                        let rotation: Rotation3<f64> = Unit::from_quaternion(Quaternion::new(
                            pose.orientation.w,
                            pose.orientation.x,
                            pose.orientation.y,
                            pose.orientation.z,
                        ))
                        .into();
                        (pose.position.x, pose.position.y, rotation.euler_angles().2)
                    };

                    fs::write(".last-pos", format!("{},{},{}", x, y, a).as_bytes()).unwrap();
                }
            });
            server::run_server().await;
            child.wait()?;
        }
    }
    Ok(())
}
