use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct TimeEntry {
    pub id: String,
    pub work_day_id: String,
    #[serde(rename = "start")]
    pub start_time: String,
    #[serde(rename = "end")]
    pub end_time: String,
    pub created_at: i64,
    pub updated_at: i64,
}
