use tauri::State;

use crate::core::database::DbState;

use super::models::{Schedule, ScheduleDetails};
use super::repository;

#[tauri::command]
pub async fn list_schedules(db: State<'_, DbState>) -> Result<Vec<Schedule>, String> {
    repository::list_schedules(&db.pool).await
}

#[tauri::command]
pub async fn get_schedule_details(
    db: State<'_, DbState>,
    schedule_id: String,
) -> Result<ScheduleDetails, String> {
    repository::get_schedule_details(&db.pool, &schedule_id).await
}

#[tauri::command]
pub async fn create_schedule(
    db: State<'_, DbState>,
    title: String,
    default_goal_minutes: i64,
    icon: Option<String>,
    color: Option<String>,
) -> Result<Schedule, String> {
    repository::create_schedule(&db.pool, &title, default_goal_minutes, icon, color).await
}

#[tauri::command]
pub async fn update_schedule(
    db: State<'_, DbState>,
    id: String,
    title: String,
    default_goal_minutes: i64,
    icon: Option<String>,
    color: Option<String>,
) -> Result<Schedule, String> {
    repository::update_schedule(&db.pool, &id, &title, default_goal_minutes, icon, color).await
}

#[tauri::command]
pub async fn delete_schedule(db: State<'_, DbState>, id: String) -> Result<(), String> {
    repository::delete_schedule(&db.pool, &id).await
}
