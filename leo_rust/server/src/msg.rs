use std::{
    collections::HashMap,
    sync::{PoisonError, RwLock, RwLockReadGuard, RwLockWriteGuard},
};

use rosrust::{DynamicMsg, RawMessage};
use thiserror::Error;

#[derive(Default)]
pub struct DynamicMsgManager {
    msgs: RwLock<HashMap<String, DynamicMsg>>,
}

#[derive(Error, Debug)]
pub enum AddMsgError<'a> {
    #[error("generate failed: {source}")]
    GenerateFailed {
        #[from]
        source: rosrust::error::Error,
    },
    #[error("access msgs failed: {inner}")]
    AccessMsgsFailed {
        inner: PoisonError<RwLockWriteGuard<'a, HashMap<String, DynamicMsg>>>,
    },
}

#[derive(Error, Debug)]
pub enum GetMsgError<'a> {
    #[error("missing msg: {msg}")]
    MissingMsg { msg: String },
    #[error("access msgs failed: {inner}")]
    AccessMsgsFailed {
        inner: PoisonError<RwLockReadGuard<'a, HashMap<String, DynamicMsg>>>,
    },
}

#[derive(Error, Debug)]
pub enum CreateRawMsgError<'a> {
    #[error("access msgs failed: {inner}")]
    AccessMsgsFailed {
        inner: PoisonError<RwLockReadGuard<'a, HashMap<String, DynamicMsg>>>,
    },
    #[error("msg not found: {ty}")]
    NotFound { ty: String },
    #[error("write msg failed: {source}")]
    WriteMsgFailed {
        #[from]
        source: std::io::Error,
    },
}

#[derive(Error, Debug)]
pub enum ConvertJsonIntoMsgError<'a> {
    #[error("json is not a object")]
    NotJsonObject,
    #[error("access msgs failed: {inner}")]
    AccessMsgsFailed {
        inner: PoisonError<RwLockReadGuard<'a, HashMap<String, DynamicMsg>>>,
    },
    #[error("msg not found: {ty}")]
    NotFound { ty: String },
    #[error("invalide field type: expected '{expected}' for '{field}', but found '{found}'")]
    InvalidFieldType {
        field: String,
        expected: String,
        found: String,
    },
    #[error("missing field: '{field}'")]
    MissingField { field: String },
    #[error("invalid msg path: '{path}'")]
    InvalidMsgPath { path: String },
    #[error("missing msg: '{msg}'")]
    MissingMsg { msg: String },
}

impl DynamicMsgManager {
    pub fn add(
        &self,
        ty: impl Into<String>,
        definition: impl Into<String>,
    ) -> Result<(), AddMsgError> {
        let ty: String = ty.into();
        let msg = DynamicMsg::new(ty.as_str(), definition.into().as_str())?;
        self.msgs
            .write()
            .map_err(|err| AddMsgError::AccessMsgsFailed { inner: err })?
            .insert(ty, msg);
        Ok(())
    }

    pub fn try_get(&self, ty: impl AsRef<str>) -> Result<DynamicMsg, GetMsgError> {
        let ty = ty.as_ref();
        self.msgs
            .read()
            .map_err(|err| GetMsgError::AccessMsgsFailed { inner: err })?
            .get(ty)
            .ok_or_else(|| GetMsgError::MissingMsg {
                msg: ty.to_string(),
            })
            .map(|x| x.to_owned())
    }

    pub fn create_raw_msg(
        &self,
        ty: impl AsRef<str>,
        msg: rosrust::MsgMessage,
    ) -> Result<RawMessage, CreateRawMsgError> {
        let ty = ty.as_ref();
        let mut raw_msg = RawMessage(Vec::new());
        self.msgs
            .read()
            .map_err(|err| CreateRawMsgError::AccessMsgsFailed { inner: err })?
            .get(ty)
            .ok_or_else(|| CreateRawMsgError::NotFound { ty: ty.to_string() })?
            .encode(&msg, &mut raw_msg.0)?;
        Ok(raw_msg)
    }

    pub fn convert_json_into_message_value(
        &self,
        msg_path: impl AsRef<str>,
        json: serde_json::Value,
    ) -> Result<rosrust::MsgMessage, ConvertJsonIntoMsgError> {
        fn invalid_field_error<'a>(
            field: impl Into<String>,
            found: impl Into<String>,
            data_type: ros_message::DataType,
            case: ros_message::FieldCase,
        ) -> ConvertJsonIntoMsgError<'a> {
            ConvertJsonIntoMsgError::InvalidFieldType {
                field: field.into() as String,
                expected: data_type.to_string() + msg_field_case_prefix_string(&case).as_ref(),
                found: found.into() as String,
            }
        }

        fn convert_number(
            num: serde_json::Number,
            data_type: ros_message::DataType,
        ) -> rosrust::MsgValue {
            match data_type {
                ros_message::DataType::F32 => {
                    rosrust::MsgValue::F32(num.as_f64().unwrap_or_default() as _)
                }
                ros_message::DataType::F64 => {
                    rosrust::MsgValue::F64(num.as_f64().unwrap_or_default() as _)
                }
                ros_message::DataType::I8(_) => {
                    rosrust::MsgValue::I8(num.as_i64().unwrap_or_default() as _)
                }
                ros_message::DataType::I16 => {
                    rosrust::MsgValue::I16(num.as_i64().unwrap_or_default() as _)
                }
                ros_message::DataType::I32 => {
                    rosrust::MsgValue::I32(num.as_i64().unwrap_or_default() as _)
                }
                ros_message::DataType::I64 => {
                    rosrust::MsgValue::I64(num.as_i64().unwrap_or_default() as _)
                }
                ros_message::DataType::U8(_) => {
                    rosrust::MsgValue::I8(num.as_u64().unwrap_or_default() as _)
                }
                ros_message::DataType::U16 => {
                    rosrust::MsgValue::I8(num.as_u64().unwrap_or_default() as _)
                }
                ros_message::DataType::U32 => {
                    rosrust::MsgValue::I8(num.as_u64().unwrap_or_default() as _)
                }
                ros_message::DataType::U64 => {
                    rosrust::MsgValue::I8(num.as_u64().unwrap_or_default() as _)
                }
                _ => unreachable!(),
            }
        }

        fn convert_array<'a>(
            manager: &'a DynamicMsgManager,
            arr: Vec<serde_json::Value>,
            data_type: ros_message::DataType,
            package: &str,
        ) -> Result<rosrust::MsgValue, ConvertJsonIntoMsgError<'a>> {
            (arr.into_iter()
                .map(|x| {
                    convert_simple(
                        manager,
                        x,
                        data_type.to_owned(),
                        ros_message::FieldCase::Unit,
                        package,
                    )
                })
                .collect::<Result<Vec<rosrust::MsgValue>, ConvertJsonIntoMsgError>>())
            .map(rosrust::MsgValue::Array)
        }

        fn convert_time<'a>(
            obj: serde_json::Map<String, serde_json::Value>,
        ) -> Result<rosrust::MsgValue, ConvertJsonIntoMsgError<'a>> {
            Ok(rosrust::MsgValue::Time(rosrust::Time {
                sec: match obj
                    .get("sec")
                    .ok_or_else(|| ConvertJsonIntoMsgError::MissingField {
                        field: "sec".to_string(),
                    })? {
                    serde_json::Value::Number(num) => num.as_u64().unwrap_or_default() as _,
                    val => {
                        return Err(invalid_field_error(
                            "sec",
                            json_value_type_str(val),
                            ros_message::DataType::Time,
                            ros_message::FieldCase::Unit,
                        ))
                    }
                },
                nsec: match obj.get("nsec").ok_or_else(|| {
                    ConvertJsonIntoMsgError::MissingField {
                        field: "nsec".to_string(),
                    }
                })? {
                    serde_json::Value::Number(num) => num.as_u64().unwrap_or_default() as _,
                    val => {
                        return Err(invalid_field_error(
                            "nsec",
                            json_value_type_str(val),
                            ros_message::DataType::Time,
                            ros_message::FieldCase::Unit,
                        ))
                    }
                },
            }))
        }

        fn convert_duration<'a>(
            obj: serde_json::Map<String, serde_json::Value>,
        ) -> Result<rosrust::MsgValue, ConvertJsonIntoMsgError<'a>> {
            Ok(rosrust::MsgValue::Time(rosrust::Time {
                sec: match obj
                    .get("sec")
                    .ok_or_else(|| ConvertJsonIntoMsgError::MissingField {
                        field: "sec".to_string(),
                    })? {
                    serde_json::Value::Number(num) => num.as_u64().unwrap_or_default() as _,
                    val => {
                        return Err(invalid_field_error(
                            "sec",
                            json_value_type_str(val),
                            ros_message::DataType::Time,
                            ros_message::FieldCase::Unit,
                        ))
                    }
                },
                nsec: match obj.get("nsec").ok_or_else(|| {
                    ConvertJsonIntoMsgError::MissingField {
                        field: "nsec".to_string(),
                    }
                })? {
                    serde_json::Value::Number(num) => num.as_u64().unwrap_or_default() as _,
                    val => {
                        return Err(invalid_field_error(
                            "nsec",
                            json_value_type_str(val),
                            ros_message::DataType::Time,
                            ros_message::FieldCase::Unit,
                        ))
                    }
                },
            }))
        }

        fn convert_object<'a>(
            manager: &'a DynamicMsgManager,
            obj: serde_json::Map<String, serde_json::Value>,
            msg: ros_message::Msg,
            package: &str,
        ) -> Result<rosrust::MsgValue, ConvertJsonIntoMsgError<'a>> {
            let entries: Result<rosrust::MsgMessage, ConvertJsonIntoMsgError> = msg
                .fields()
                .iter()
                .map(|field| match obj.get(field.name()) {
                    None | Some(serde_json::Value::Null) => {
                        Err(ConvertJsonIntoMsgError::MissingField {
                            field: field.name().to_string(),
                        })
                    }
                    Some(v) => convert_simple(
                        manager,
                        v.to_owned(),
                        field.datatype().to_owned(),
                        field.case().to_owned(),
                        package,
                    )
                    .map(|v| (field.name().to_string(), v))
                    .map_err(|err| match err {
                        ConvertJsonIntoMsgError::MissingField { field: nfield } => {
                            ConvertJsonIntoMsgError::MissingField {
                                field: format!("{}.{}", field.name(), nfield),
                            }
                        }
                        ConvertJsonIntoMsgError::InvalidFieldType {
                            field: nfield,
                            expected,
                            found,
                        } => ConvertJsonIntoMsgError::InvalidFieldType {
                            field: format!("{}.{}", field.name(), nfield),
                            expected,
                            found,
                        },
                        _ => err,
                    }),
                })
                .collect();
            entries.map(rosrust::MsgValue::Message)
        }

        fn convert_simple<'a>(
            manager: &'a DynamicMsgManager,
            json: serde_json::Value,
            data_type: ros_message::DataType,
            case: ros_message::FieldCase,
            package: &str,
        ) -> Result<rosrust::MsgValue, ConvertJsonIntoMsgError<'a>> {
            match json {
                serde_json::Value::Null => Err(ConvertJsonIntoMsgError::MissingField {
                    field: "".to_string(),
                }),
                serde_json::Value::Object(val) => match &data_type {
                    ros_message::DataType::GlobalMessage(gmsg) => {
                        if let ros_message::FieldCase::Unit | ros_message::FieldCase::Const(_) =
                            case
                        {
                            let gmsg_string = gmsg.to_string();
                            convert_object(
                                manager,
                                val,
                                manager
                                    .msgs
                                    .read()
                                    .map_err(|err| ConvertJsonIntoMsgError::AccessMsgsFailed {
                                        inner: err,
                                    })?
                                    .get(gmsg_string.as_str())
                                    .ok_or_else(|| ConvertJsonIntoMsgError::MissingMsg {
                                        msg: gmsg_string.to_owned(),
                                    })?
                                    .msg()
                                    .to_owned(),
                                package,
                            )
                        } else {
                            Err(invalid_field_error("", "object", data_type, case))
                        }
                    }
                    ros_message::DataType::LocalMessage(lmsg) => {
                        if let ros_message::FieldCase::Unit | ros_message::FieldCase::Const(_) =
                            case
                        {
                            let gmsg_string = format!("{package}/{lmsg}");
                            convert_object(
                                manager,
                                val,
                                manager
                                    .msgs
                                    .read()
                                    .map_err(|err| ConvertJsonIntoMsgError::AccessMsgsFailed {
                                        inner: err,
                                    })?
                                    .get(gmsg_string.as_str())
                                    .ok_or_else(|| ConvertJsonIntoMsgError::MissingMsg {
                                        msg: gmsg_string.to_owned(),
                                    })?
                                    .msg()
                                    .to_owned(),
                                package,
                            )
                        } else {
                            Err(invalid_field_error("", "object", data_type, case))
                        }
                    }
                    ros_message::DataType::Time => {
                        if let ros_message::FieldCase::Unit | ros_message::FieldCase::Const(_) =
                            case
                        {
                            convert_time(val)
                        } else {
                            Err(invalid_field_error("", "object", data_type, case))
                        }
                    }
                    ros_message::DataType::Duration => {
                        if let ros_message::FieldCase::Unit | ros_message::FieldCase::Const(_) =
                            case
                        {
                            convert_duration(val)
                        } else {
                            Err(invalid_field_error("", "object", data_type, case))
                        }
                    }
                    _ => Err(invalid_field_error("", "object", data_type, case)),
                },
                serde_json::Value::Array(val) => {
                    if let ros_message::FieldCase::Array(_) | ros_message::FieldCase::Vector = case
                    {
                        convert_array(manager, val, data_type.to_owned(), package)
                    } else {
                        Err(invalid_field_error("", "array", data_type, case))
                    }
                }
                serde_json::Value::Bool(val) => {
                    if let ros_message::DataType::Bool = data_type {
                        if let ros_message::FieldCase::Unit | ros_message::FieldCase::Const(_) =
                            case
                        {
                            Ok(rosrust::MsgValue::Bool(val))
                        } else {
                            Err(invalid_field_error("", "bool", data_type, case))
                        }
                    } else {
                        Err(invalid_field_error("", "bool", data_type, case))
                    }
                }
                serde_json::Value::String(val) => {
                    if let ros_message::DataType::String = data_type {
                        if let ros_message::FieldCase::Unit | ros_message::FieldCase::Const(_) =
                            case
                        {
                            Ok(rosrust::MsgValue::String(val))
                        } else {
                            Err(invalid_field_error("", "string", data_type, case))
                        }
                    } else {
                        Err(invalid_field_error("", "string", data_type, case))
                    }
                }
                serde_json::Value::Number(val) => {
                    if let ros_message::DataType::F32
                    | ros_message::DataType::F64
                    | ros_message::DataType::I8(_)
                    | ros_message::DataType::I16
                    | ros_message::DataType::I32
                    | ros_message::DataType::I64
                    | ros_message::DataType::U8(_)
                    | ros_message::DataType::U16
                    | ros_message::DataType::U32
                    | ros_message::DataType::U64 = data_type
                    {
                        if let ros_message::FieldCase::Unit | ros_message::FieldCase::Const(_) =
                            case
                        {
                            Ok(convert_number(val, data_type))
                        } else {
                            Err(invalid_field_error("", "number", data_type, case))
                        }
                    } else {
                        Err(invalid_field_error("", "number", data_type, case))
                    }
                }
            }
        }

        let msg_path = msg_path.as_ref();
        let msg = self
            .msgs
            .read()
            .map_err(|err| ConvertJsonIntoMsgError::AccessMsgsFailed { inner: err })?
            .get(msg_path)
            .ok_or_else(|| ConvertJsonIntoMsgError::NotFound {
                ty: msg_path.to_string(),
            })?
            .msg()
            .to_owned();
        if let serde_json::Value::Object(json) = json {
            if let Ok(rosrust::MsgValue::Message(msg_val)) = convert_object(
                self,
                json,
                msg,
                msg_path
                    .split_once('/')
                    .ok_or_else(|| ConvertJsonIntoMsgError::InvalidMsgPath {
                        path: msg_path.to_string(),
                    })?
                    .0,
            ) {
                Ok(msg_val)
            } else {
                unreachable!()
            }
        } else {
            Err(ConvertJsonIntoMsgError::NotJsonObject)
        }
    }
}

fn json_value_type_str(value: &serde_json::Value) -> &str {
    match value {
        serde_json::Value::Array(_) => "serde_json::Value::Array",
        serde_json::Value::Bool(_) => "serde_json::Value::Bool",
        serde_json::Value::Null => "serde_json::Value::Null",
        serde_json::Value::Number(_) => "serde_json::Value::Number",
        serde_json::Value::Object(_) => "serde_json::Value::Object",
        serde_json::Value::String(_) => "serde_json::Value::String",
    }
}

fn msg_field_case_prefix_string(msg_field_case: &ros_message::FieldCase) -> String {
    match msg_field_case {
        ros_message::FieldCase::Array(len) => format!("[{len}]"),
        ros_message::FieldCase::Const(s) => format!("={s}"),
        ros_message::FieldCase::Unit => "".to_string(),
        ros_message::FieldCase::Vector => "[]".to_string(),
    }
}

#[derive(Debug, Error)]
pub enum ConvertMessageIntoJsonError {
    #[error("serde json to value failed: {source}")]
    SerdeJsonToValueFailed {
        #[from]
        source: serde_json::Error,
    },
    #[error("incorrect serde json to value: expected 'rosrust::MsgValue' to 'serde_json::Value::Object', but found '{found}'")]
    IncorrectSerdeJsonToValue { found: String },
}

pub fn convert_message_into_json(
    msg: rosrust::MsgValue,
) -> Result<serde_json::Value, ConvertMessageIntoJsonError> {
    fn convert_message_json_into_simple_json(
        msg_json: serde_json::Value,
    ) -> Result<serde_json::Value, ConvertMessageIntoJsonError> {
        match msg_json {
            serde_json::Value::Object(obj) => {
                let (_, v) = obj.into_iter().next().ok_or_else(|| {
                    ConvertMessageIntoJsonError::IncorrectSerdeJsonToValue {
                        found: "empty object".to_string(),
                    }
                })?;
                Ok(match v {
                    serde_json::Value::Null => serde_json::Value::Null,
                    serde_json::Value::Number(num) => serde_json::Value::Number(num),
                    serde_json::Value::Bool(b) => serde_json::Value::Bool(b),
                    serde_json::Value::String(s) => serde_json::Value::String(s),
                    serde_json::Value::Array(arr) => serde_json::Value::Array(
                        (arr.into_iter()
                            .map(convert_message_json_into_simple_json)
                            .collect::<Result<Vec<_>, _>>())?,
                    ),
                    serde_json::Value::Object(obj) => {
                        serde_json::Value::Object(serde_json::Map::from_iter(
                            obj.into_iter()
                                .map(|(k, v)| {
                                    convert_message_json_into_simple_json(v).map(|v| (k, v))
                                })
                                .collect::<Result<Vec<_>, _>>()?,
                        ))
                    }
                })
            }
            val => Err(ConvertMessageIntoJsonError::IncorrectSerdeJsonToValue {
                found: json_value_type_str(&val).to_string(),
            }),
        }
    }

    convert_message_json_into_simple_json(serde_json::to_value(msg)?)
}

#[cfg(test)]
mod test {
    use crate::msg::convert_message_into_json;

    use super::DynamicMsgManager;

    #[test]
    fn json_to_msg() {
        let msg_path = "std_msgs/String";
        let msg_definition = include_str!("../ros/msgs/std_msgs/msg/String.msg");
        let dmsg_man = DynamicMsgManager::default();
        dmsg_man
            .add(msg_path, msg_definition)
            .expect("add msg failed");
        let msg_val = dmsg_man
            .convert_json_into_message_value(
                "std_msgs/String",
                serde_json::Value::Object(serde_json::Map::from_iter([(
                    "data".to_string(),
                    serde_json::Value::String("az".to_string()),
                )])),
            )
            .expect("convert failed");
        let data = msg_val.get("data").expect("no 'data' in converted message");
        let str = data
            .as_str()
            .unwrap_or_else(|| panic!("'data' is expected 'String' but found '{}'", data));
        assert_eq!(str, "az", "'data' is not 'az'")
    }

    #[test]
    fn msg_to_json() {
        assert_eq!(
            serde_json::Value::Object(serde_json::Map::from_iter([(
                "data".to_string(),
                serde_json::Value::String("az".to_string()),
            )])),
            convert_message_into_json(rosrust::MsgValue::Message(rosrust::MsgMessage::from_iter(
                [(
                    "data".to_string(),
                    rosrust::MsgValue::String("az".to_string())
                )]
            )))
            .expect("convert failed")
        );
    }
}
