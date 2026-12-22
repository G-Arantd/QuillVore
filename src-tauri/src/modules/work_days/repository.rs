use std::collections::HashMap;

use sqlx::SqlitePool;
use uuid::Uuid;

use crate::modules::time_entries::repository as time_entries_repo;

use super::models::{WorkDay, WorkDayRow};

fn validate_date(value: &str) -> Result<(), String> {
    let trimmed = value.trim();
    let bytes = trimmed.as_bytes();
    if bytes.len() != 10 || bytes[4] != b'-' || bytes[7] != b'-' {
        return Err(format!("Data inválida '{value}'. Use o formato YYYY-MM-DD."));
    }

    let _year: u16 = trimmed[0..4]
        .parse()
        .map_err(|_| format!("Ano inválido na data '{value}'."))?;
    let month: u8 = trimmed[5..7]
        .parse()
        .map_err(|_| format!("Mês inválido na data '{value}'."))?;
    let day: u8 = trimmed[8..10]
        .parse()
        .map_err(|_| format!("Dia inválido na data '{value}'."))?;

    if !(1..=12).contains(&month) || !(1..=31).contains(&day) {
        return Err(format!("Data fora de faixa válida: '{value}'."));
    }

    Ok(())
}

fn validate_optional_goal(goal: Option<i64>) -> Result<(), String> {
    if let Some(minutes) = goal
        && !(0..=1440).contains(&minutes)
    {
        return Err("A meta diária deve estar entre 0 e 1440 minutos.".to_string());
    }
    Ok(())
}

pub async fn list_by_schedule(pool: &SqlitePool, schedule_id: &str) -> Result<Vec<WorkDay>, String> {
    let rows = sqlx::query_as::<_, WorkDayRow>(
        "SELECT id, schedule_id, date, custom_goal_minutes, created_at, updated_at
         FROM work_days
         WHERE schedule_id = ?1
         ORDER BY date DESC",
    )
    .bind(schedule_id)
    .fetch_all(pool)
    .await
    .map_err(|e| format!("Erro ao listar dias do cronograma: {e}"))?;

    let all_entries = time_entries_repo::list_by_schedule(pool, schedule_id).await?;
    let mut entries_map: HashMap<String, Vec<_>> = HashMap::new();
    for entry in all_entries {
        entries_map
            .entry(entry.work_day_id.clone())
            .or_default()
            .push(entry);
    }

    Ok(rows
        .into_iter()
        .map(|row| {
            let intervals = entries_map.remove(&row.id).unwrap_or_default();
            WorkDay::from_row(row, intervals)
        })
        .collect())
}

pub async fn create_work_day(
    pool: &SqlitePool,
    schedule_id: &str,
    date: &str,
    custom_goal_minutes: Option<i64>,
) -> Result<WorkDay, String> {
    let date_trimmed = date.trim();
    validate_date(date_trimmed)?;
    validate_optional_goal(custom_goal_minutes)?;

    let id = Uuid::now_v7().to_string();

    sqlx::query(
        "INSERT INTO work_days (id, schedule_id, date, custom_goal_minutes)
         VALUES (?1, ?2, ?3, ?4)",
    )
    .bind(&id)
    .bind(schedule_id)
    .bind(date_trimmed)
    .bind(custom_goal_minutes)
    .execute(pool)
    .await
    .map_err(|e| {
        if let sqlx::Error::Database(ref db_err) = e
            && db_err.is_unique_violation()
        {
            return format!("Já existe um registro para o dia {date_trimmed} neste cronograma.");
        }
        format!("Erro ao criar dia de trabalho: {e}")
    })?;

    let row = sqlx::query_as::<_, WorkDayRow>(
        "SELECT id, schedule_id, date, custom_goal_minutes, created_at, updated_at
         FROM work_days
         WHERE id = ?1",
    )
    .bind(&id)
    .fetch_one(pool)
    .await
    .map_err(|e| format!("Erro ao carregar dia criado: {e}"))?;

    Ok(WorkDay::from_row(row, Vec::new()))
}

pub async fn update_work_day_goal(
    pool: &SqlitePool,
    id: &str,
    custom_goal_minutes: Option<i64>,
) -> Result<WorkDay, String> {
    validate_optional_goal(custom_goal_minutes)?;

    let result = sqlx::query(
        "UPDATE work_days
         SET custom_goal_minutes = ?1
         WHERE id = ?2",
    )
    .bind(custom_goal_minutes)
    .bind(id)
    .execute(pool)
    .await
    .map_err(|e| format!("Erro ao atualizar meta do dia: {e}"))?;

    if result.rows_affected() == 0 {
        return Err("Dia de trabalho não encontrado.".to_string());
    }

    let row = sqlx::query_as::<_, WorkDayRow>(
        "SELECT id, schedule_id, date, custom_goal_minutes, created_at, updated_at
         FROM work_days
         WHERE id = ?1",
    )
    .bind(id)
    .fetch_one(pool)
    .await
    .map_err(|e| format!("Erro ao carregar dia atualizado: {e}"))?;

    let intervals = time_entries_repo::list_by_work_day(pool, id).await?;
    Ok(WorkDay::from_row(row, intervals))
}

pub async fn delete_work_day(pool: &SqlitePool, id: &str) -> Result<(), String> {
    sqlx::query("DELETE FROM work_days WHERE id = ?1")
        .bind(id)
        .execute(pool)
        .await
        .map_err(|e| format!("Erro ao remover dia de trabalho: {e}"))?;

    Ok(())
}
