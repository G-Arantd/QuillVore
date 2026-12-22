use sqlx::SqlitePool;
use uuid::Uuid;

use crate::modules::work_days::repository as work_days_repo;

use super::models::{Schedule, ScheduleDetails};

fn validate_title(title: &str) -> Result<String, String> {
    let trimmed = title.trim();
    if trimmed.is_empty() {
        return Err("O título do cronograma é obrigatório.".to_string());
    }
    if trimmed.chars().count() > 120 {
        return Err("O título do cronograma deve ter no máximo 120 caracteres.".to_string());
    }
    Ok(trimmed.to_string())
}

fn validate_goal(default_goal_minutes: i64) -> Result<(), String> {
    if !(0..=1440).contains(&default_goal_minutes) {
        return Err("A meta diária padrão deve estar entre 0 e 1440 minutos.".to_string());
    }
    Ok(())
}

fn normalize_optional(value: Option<String>) -> Option<String> {
    value.and_then(|raw| {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            None
        } else {
            Some(trimmed.to_string())
        }
    })
}

pub async fn list_schedules(pool: &SqlitePool) -> Result<Vec<Schedule>, String> {
    sqlx::query_as::<_, Schedule>(
        "SELECT id, title, default_goal_minutes, icon, color, created_at, updated_at
         FROM schedules
         ORDER BY created_at ASC",
    )
    .fetch_all(pool)
    .await
    .map_err(|e| format!("Erro ao listar cronogramas: {e}"))
}

pub async fn get_schedule_details(
    pool: &SqlitePool,
    schedule_id: &str,
) -> Result<ScheduleDetails, String> {
    let schedule = sqlx::query_as::<_, Schedule>(
        "SELECT id, title, default_goal_minutes, icon, color, created_at, updated_at
         FROM schedules
         WHERE id = ?1",
    )
    .bind(schedule_id)
    .fetch_optional(pool)
    .await
    .map_err(|e| format!("Erro ao buscar cronograma: {e}"))?;

    let Some(schedule) = schedule else {
        return Err("Cronograma não encontrado.".to_string());
    };

    let days = work_days_repo::list_by_schedule(pool, schedule_id).await?;
    Ok(ScheduleDetails { schedule, days })
}

pub async fn create_schedule(
    pool: &SqlitePool,
    title: &str,
    default_goal_minutes: i64,
    icon: Option<String>,
    color: Option<String>,
) -> Result<Schedule, String> {
    let clean_title = validate_title(title)?;
    validate_goal(default_goal_minutes)?;
    let clean_icon = normalize_optional(icon);
    let clean_color = normalize_optional(color);

    let id = Uuid::now_v7().to_string();

    sqlx::query(
        "INSERT INTO schedules (id, title, default_goal_minutes, icon, color)
         VALUES (?1, ?2, ?3, ?4, ?5)",
    )
    .bind(&id)
    .bind(&clean_title)
    .bind(default_goal_minutes)
    .bind(&clean_icon)
    .bind(&clean_color)
    .execute(pool)
    .await
    .map_err(|e| format!("Erro ao criar cronograma: {e}"))?;

    sqlx::query_as::<_, Schedule>(
        "SELECT id, title, default_goal_minutes, icon, color, created_at, updated_at
         FROM schedules
         WHERE id = ?1",
    )
    .bind(&id)
    .fetch_one(pool)
    .await
    .map_err(|e| format!("Erro ao carregar cronograma criado: {e}"))
}

pub async fn update_schedule(
    pool: &SqlitePool,
    id: &str,
    title: &str,
    default_goal_minutes: i64,
    icon: Option<String>,
    color: Option<String>,
) -> Result<Schedule, String> {
    let clean_title = validate_title(title)?;
    validate_goal(default_goal_minutes)?;
    let clean_icon = normalize_optional(icon);
    let clean_color = normalize_optional(color);

    let result = sqlx::query(
        "UPDATE schedules
         SET title = ?1, default_goal_minutes = ?2, icon = ?3, color = ?4
         WHERE id = ?5",
    )
    .bind(&clean_title)
    .bind(default_goal_minutes)
    .bind(&clean_icon)
    .bind(&clean_color)
    .bind(id)
    .execute(pool)
    .await
    .map_err(|e| format!("Erro ao atualizar cronograma: {e}"))?;

    if result.rows_affected() == 0 {
        return Err("Cronograma não encontrado.".to_string());
    }

    sqlx::query_as::<_, Schedule>(
        "SELECT id, title, default_goal_minutes, icon, color, created_at, updated_at
         FROM schedules
         WHERE id = ?1",
    )
    .bind(id)
    .fetch_one(pool)
    .await
    .map_err(|e| format!("Erro ao carregar cronograma atualizado: {e}"))
}

pub async fn delete_schedule(pool: &SqlitePool, id: &str) -> Result<(), String> {
    sqlx::query("DELETE FROM schedules WHERE id = ?1")
        .bind(id)
        .execute(pool)
        .await
        .map_err(|e| format!("Erro ao remover cronograma: {e}"))?;

    Ok(())
}
