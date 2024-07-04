use std::{ops::Deref, path::PathBuf};

use crate::{msg::DynamicMsgManager, ROS_DIR};

mod services;

pub struct Options {
    pub msg_path: Option<PathBuf>,
    pub port: Option<u16>,
}

pub struct MsgPath(pub PathBuf);

impl Deref for MsgPath {
    type Target = PathBuf;
    fn deref(&self) -> &Self::Target {
        &self.0
    }
}

#[derive()]
pub struct ServerDynamicMsgManager(pub DynamicMsgManager);

impl Deref for ServerDynamicMsgManager {
    type Target = DynamicMsgManager;
    fn deref(&self) -> &Self::Target {
        &self.0
    }
}

pub async fn run(options: impl Into<Options>) -> std::io::Result<()> {
    let options: Options = options.into();

    actix_web::HttpServer::new(move || {
        let mut dmsgman = DynamicMsgManager::default();
        include_msgs(&mut dmsgman);

        actix_web::App::new()
            .app_data(MsgPath(
                options.msg_path.to_owned().unwrap_or(PathBuf::from(".")),
            ))
            .app_data(ServerDynamicMsgManager(dmsgman))
            .configure(services::config_services)
    })
    .bind(("0.0.0.0", options.port.unwrap_or(5679)))?
    .run()
    .await
}

fn include_msgs(dmsgman: &mut DynamicMsgManager) {
    if let Some(msgs_dir) = ROS_DIR.get_dir("msgs") {
        for package_entry in msgs_dir.entries() {
            if let Some(package_dir) = package_entry.as_dir() {
                let package = package_dir
                    .path()
                    .file_name()
                    .expect("include_msgs failed")
                    .to_string_lossy()
                    .to_string();
                if let Some(msg_dir) = package_dir.get_dir("msg") {
                    for msg in msg_dir.entries() {
                        if let Some(msg_file) = msg.as_file() {
                            let msg = msg_file
                                .path()
                                .file_name()
                                .expect("include_msgs failed")
                                .to_string_lossy()
                                .to_string();
                            let msg_path = format!("{}/{}", package, msg);
                            dmsgman
                                .add(
                                    msg_path,
                                    msg_file.contents_utf8().expect("include_msgs failed"),
                                )
                                .expect("include_msgs failed");
                        }
                    }
                }
                if let Some(msg_dir) = package_dir.get_dir("srv") {
                    for msg in msg_dir.entries() {
                        if let Some(msg_file) = msg.as_file() {
                            let msg = msg_file
                                .path()
                                .file_name()
                                .expect("include_msgs failed")
                                .to_string_lossy()
                                .to_string();
                            let msg_path = format!("{}/{}", package, msg);
                            let (req, res) = msg_file
                                .contents_utf8()
                                .expect("include_msgs failed")
                                .split_once("---")
                                .expect("include_msgs failed");
                            dmsgman
                                .add(msg_path.to_owned() + "Req", req)
                                .expect("include_msgs failed");
                            dmsgman
                                .add(msg_path + "Res", res)
                                .expect("include_msgs failed");
                        }
                    }
                }
            }
        }
    }
}

#[cfg(test)]
mod test {
    use crate::msg::DynamicMsgManager;

    use super::include_msgs;

    #[test]
    fn test_include_msgs() {
        include_msgs(&mut DynamicMsgManager::default());
    }
}
