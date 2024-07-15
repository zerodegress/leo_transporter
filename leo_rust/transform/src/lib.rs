use std::ops::Add;

use bimap::BiMap;
// use js_sys::Array;
use petgraph::{
    algo::dijkstra,
    graph::{NodeIndex, UnGraph},
};
use serde::{Deserialize, Serialize};
use wasm_bindgen::prelude::*;
// use web_sys::console;

#[wasm_bindgen]
pub fn greet(name: &str) -> String {
    format!("Hello '{}'!", name)
}

#[derive(Deserialize, Serialize)]
pub struct TfMessage {
    pub transforms: Vec<TransformStamped>,
}

#[derive(Deserialize, Serialize)]
pub struct TransformStamped {
    pub header: Header,
    pub child_frame_id: String,
    pub transform: Transform,
}

#[derive(Deserialize, Serialize)]
pub struct Transform {
    pub translation: Vector3,
    pub rotation: Quaternion,
}

#[derive(Deserialize, Serialize)]
pub struct Vector3 {
    pub x: f64,
    pub y: f64,
    pub z: f64,
}

#[derive(Deserialize, Serialize)]
pub struct Quaternion {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub w: f64,
}

#[derive(Deserialize, Serialize)]
pub struct Header {
    pub seq: u32,
    pub stamp: Time,
    pub frame_id: String,
}

#[derive(Deserialize, Serialize)]
pub struct Time {
    pub secs: u64,
    pub nsecs: u64,
}

#[derive(Clone, Copy, Debug, Default)]
struct MeasurableTransform {
    pub cost: u32,
    pub translation: nalgebra::Translation3<f64>,
    pub rotation: nalgebra::Quaternion<f64>,
}

impl Add<Self> for MeasurableTransform {
    type Output = Self;
    fn add(self, rhs: Self) -> Self::Output {
        Self {
            cost: self.cost + rhs.cost,
            translation: self.translation * rhs.translation,
            rotation: self.rotation * rhs.rotation,
        }
    }
}

impl PartialEq for MeasurableTransform {
    fn eq(&self, other: &Self) -> bool {
        self.cost == other.cost
    }
}

impl PartialOrd for MeasurableTransform {
    fn partial_cmp(&self, other: &Self) -> Option<std::cmp::Ordering> {
        self.cost.partial_cmp(&other.cost)
    }
}

#[wasm_bindgen]
pub fn lookup_transform_from_bufs(
    buf: JsValue,
    target: &str,
    from: &str,
) -> Result<JsValue, JsError> {
    let buf: TfMessage = serde_wasm_bindgen::from_value(buf).map_err(JsError::from)?;
    let transforms: Vec<_> = buf
        .transforms
        .into_iter()
        .map(|transform_stamped| {
            (
                transform_stamped.header.frame_id,
                transform_stamped.child_frame_id,
                (
                    nalgebra::Translation3::new(
                        transform_stamped.transform.translation.x,
                        transform_stamped.transform.translation.y,
                        transform_stamped.transform.translation.z,
                    ),
                    nalgebra::Quaternion::new(
                        transform_stamped.transform.rotation.w,
                        transform_stamped.transform.rotation.x,
                        transform_stamped.transform.rotation.y,
                        transform_stamped.transform.rotation.z,
                    ),
                ),
            )
        })
        .collect();
    let mut id_map = BiMap::<String, NodeIndex<u32>>::new();
    let mut graph = UnGraph::new_undirected();
    for (frame_id, child_frame_id, transform) in transforms.iter() {
        let frame_id_node = {
            if let Some(node) = id_map.get_by_left(frame_id) {
                node.to_owned()
            } else {
                let node = graph.add_node(frame_id.to_owned());
                id_map.insert(frame_id.to_owned(), node);
                node
            }
        };
        let child_frame_id_node = {
            if let Some(node) = id_map.get_by_left(child_frame_id) {
                node.to_owned()
            } else {
                let node = graph.add_node(child_frame_id.to_owned());
                id_map.insert(child_frame_id.to_owned(), node);
                node
            }
        };
        graph.add_edge(frame_id_node, child_frame_id_node, transform.to_owned());
    }
    let from_id = id_map
        .get_by_left(from)
        .ok_or_else(|| JsError::new(format!("from '{}' not exists", from).as_str()))?;
    let target_id = id_map
        .get_by_left(target)
        .ok_or_else(|| JsError::new(format!("target '{}' not exists", from).as_str()))?;
    // console::log(&Array::of1(&JsValue::from_str(
    //     format!("target: {}", target_id.index()).as_str(),
    // )));
    let transformed = {
        let t = dijkstra(&graph, *from_id, Some(*target_id), |e| {
            MeasurableTransform {
                cost: 1,
                translation: e.weight().0.to_owned(),
                rotation: e.weight().1.to_owned(),
            }
        });
        t
    }
    .get(target_id)
    .ok_or_else(|| {
        JsError::new(format!("cannot transform from '{}' to '{}'", from, target).as_str())
    })?
    .to_owned();

    Ok(serde_wasm_bindgen::to_value(&Transform {
        translation: Vector3 {
            x: transformed.translation.x,
            y: transformed.translation.y,
            z: transformed.translation.z,
        },
        rotation: Quaternion {
            x: transformed.rotation.i,
            y: transformed.rotation.j,
            z: transformed.rotation.k,
            w: transformed.rotation.w,
        },
    })?)
}
