use tauri::State;

use crate::core::database::DbState;

use super::models::WorkDay;
use super::repository;

#[tauri::command]
pub async fn create_work_day(
    db: State<'_, DbState>,
    schedule_id: String,
    date: String,
    custom_goal_minutes: Option<i64>,
) -> Result<WorkDay, String> {
    repository::create_work_day(&db.pool, &schedule_id, &date, custom_goal_minutes).await
}

#[tauri::command]
pub async fn update_work_day_goal(
    db: State<'_, DbState>,
    id: String,
    custom_goal_minutes: Option<i64>,
) -> Result<WorkDay, String> {
    repository::update_work_day_goal(&db.pool, &id, custom_goal_minutes).await
}

#[tauri::command]
pub async fn delete_work_day(db: State<'_, DbState>, id: String) -> Result<(), String> {
    repository::delete_work_day(&db.pool, &id).await
}
