use serde::{Deserialize, Serialize};

use crate::modules::time_entries::models::TimeEntry;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct WorkDayRow {
    pub id: String,
    pub schedule_id: String,
    pub date: String,
    pub custom_goal_minutes: Option<i64>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WorkDay {
    pub id: String,
    pub schedule_id: String,
    pub date: String,
    pub custom_goal_minutes: Option<i64>,
    pub intervals: Vec<TimeEntry>,
    pub created_at: i64,
    pub updated_at: i64,
}

impl WorkDay {
    pub fn from_row(row: WorkDayRow, intervals: Vec<TimeEntry>) -> Self {
        Self {
            id: row.id,
            schedule_id: row.schedule_id,
            date: row.date,
            custom_goal_minutes: row.custom_goal_minutes,
            intervals,
            created_at: row.created_at,
            updated_at: row.updated_at,
        }
    }
}
