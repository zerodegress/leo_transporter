#[derive(serde::Deserialize, serde::Serialize, Clone, Default)]
pub struct RosTime {
    pub secs: u64,
    pub nsecs: u64,
}

#[derive(serde::Deserialize, serde::Serialize, Clone, Default)]
pub struct TransformStamped {
    pub transform: Transform,
}

#[derive(serde::Deserialize, serde::Serialize, Clone, Default)]
pub struct Transform {
    pub translation: Translation,
    pub rotation: Quaternion,
}

#[derive(serde::Deserialize, serde::Serialize, Clone, Default)]
pub struct Translation {
    pub x: f32,
    pub y: f32,
    pub z: f32,
}

#[derive(serde::Deserialize, serde::Serialize, Clone, Default)]
pub struct Quaternion {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub w: f32,
}
