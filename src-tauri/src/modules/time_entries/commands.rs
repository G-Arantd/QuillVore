use tauri::State;

use crate::core::database::DbState;

use super::models::TimeEntry;
use super::repository;

#[tauri::command]
pub async fn create_time_entry(
    db: State<'_, DbState>,
    work_day_id: String,
    start: String,
    end: String,
) -> Result<TimeEntry, String> {
    repository::create_time_entry(&db.pool, &work_day_id, &start, &end).await
}

#[tauri::command]
pub async fn update_time_entry(
    db: State<'_, DbState>,
    id: String,
    start: String,
    end: String,
) -> Result<TimeEntry, String> {
    repository::update_time_entry(&db.pool, &id, &start, &end).await
}

#[tauri::command]
pub async fn delete_time_entry(db: State<'_, DbState>, id: String) -> Result<(), String> {
    repository::delete_time_entry(&db.pool, &id).await
}
