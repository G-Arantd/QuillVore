use sqlx::SqlitePool;
use uuid::Uuid;

use super::models::TimeEntry;

pub fn parse_hhmm(value: &str) -> Result<u16, String> {
    let trimmed = value.trim();
    let bytes = trimmed.as_bytes();
    if bytes.len() != 5 || bytes[2] != b':' {
        return Err(format!("Horário inválido '{value}'. Use o formato HH:mm."));
    }

    let hours: u16 = trimmed[0..2]
        .parse()
        .map_err(|_| format!("Horário inválido '{value}'."))?;
    let minutes: u16 = trimmed[3..5]
        .parse()
        .map_err(|_| format!("Horário inválido '{value}'."))?;

    if hours > 23 || minutes > 59 {
        return Err(format!("Horário fora do intervalo 00:00–23:59: '{value}'."));
    }

    Ok(hours * 60 + minutes)
}

fn validate_range(start: &str, end: &str) -> Result<(), String> {
    let start_min = parse_hhmm(start)?;
    let end_min = parse_hhmm(end)?;

    if end_min <= start_min {
        return Err("O horário de término deve ser maior que o horário de início.".to_string());
    }

    Ok(())
}

async fn ensure_no_overlap(
    pool: &SqlitePool,
    work_day_id: &str,
    exclude_id: Option<&str>,
    start: &str,
    end: &str,
) -> Result<(), String> {
    let conflict: Option<(String, String)> = sqlx::query_as(
        "SELECT start_time, end_time
         FROM time_entries
         WHERE work_day_id = ?1
           AND (?2 IS NULL OR id != ?2)
           AND start_time < ?4
           AND end_time > ?3
         LIMIT 1",
    )
    .bind(work_day_id)
    .bind(exclude_id)
    .bind(start)
    .bind(end)
    .fetch_optional(pool)
    .await
    .map_err(|e| format!("Erro ao verificar sobreposição de intervalos: {e}"))?;

    if let Some((conflict_start, conflict_end)) = conflict {
        return Err(format!(
            "O intervalo sobrepõe um registro existente ({conflict_start} – {conflict_end})."
        ));
    }

    Ok(())
}

pub async fn list_by_work_day(pool: &SqlitePool, work_day_id: &str) -> Result<Vec<TimeEntry>, String> {
    sqlx::query_as::<_, TimeEntry>(
        "SELECT id, work_day_id, start_time, end_time, created_at, updated_at
         FROM time_entries
         WHERE work_day_id = ?1
         ORDER BY start_time ASC",
    )
    .bind(work_day_id)
    .fetch_all(pool)
    .await
    .map_err(|e| format!("Erro ao listar intervalos do dia: {e}"))
}

pub async fn list_by_schedule(pool: &SqlitePool, schedule_id: &str) -> Result<Vec<TimeEntry>, String> {
    sqlx::query_as::<_, TimeEntry>(
        "SELECT te.id, te.work_day_id, te.start_time, te.end_time, te.created_at, te.updated_at
         FROM time_entries te
         INNER JOIN work_days wd ON wd.id = te.work_day_id
         WHERE wd.schedule_id = ?1
         ORDER BY te.start_time ASC",
    )
    .bind(schedule_id)
    .fetch_all(pool)
    .await
    .map_err(|e| format!("Erro ao listar intervalos do cronograma: {e}"))
}

pub async fn create_time_entry(
    pool: &SqlitePool,
    work_day_id: &str,
    start: &str,
    end: &str,
) -> Result<TimeEntry, String> {
    let start_trimmed = start.trim();
    let end_trimmed = end.trim();
    validate_range(start_trimmed, end_trimmed)?;
    ensure_no_overlap(pool, work_day_id, None, start_trimmed, end_trimmed).await?;

    let id = Uuid::now_v7().to_string();

    sqlx::query(
        "INSERT INTO time_entries (id, work_day_id, start_time, end_time)
         VALUES (?1, ?2, ?3, ?4)",
    )
    .bind(&id)
    .bind(work_day_id)
    .bind(start_trimmed)
    .bind(end_trimmed)
    .execute(pool)
    .await
    .map_err(|e| format!("Erro ao criar intervalo: {e}"))?;

    sqlx::query_as::<_, TimeEntry>(
        "SELECT id, work_day_id, start_time, end_time, created_at, updated_at
         FROM time_entries
         WHERE id = ?1",
    )
    .bind(&id)
    .fetch_one(pool)
    .await
    .map_err(|e| format!("Erro ao carregar intervalo criado: {e}"))
}

pub async fn update_time_entry(
    pool: &SqlitePool,
    id: &str,
    start: &str,
    end: &str,
) -> Result<TimeEntry, String> {
    let start_trimmed = start.trim();
    let end_trimmed = end.trim();
    validate_range(start_trimmed, end_trimmed)?;

    let work_day_id: Option<(String,)> =
        sqlx::query_as("SELECT work_day_id FROM time_entries WHERE id = ?1")
            .bind(id)
            .fetch_optional(pool)
            .await
            .map_err(|e| format!("Erro ao buscar intervalo: {e}"))?;

    let Some((work_day_id,)) = work_day_id else {
        return Err("Intervalo não encontrado.".to_string());
    };

    ensure_no_overlap(pool, &work_day_id, Some(id), start_trimmed, end_trimmed).await?;

    sqlx::query(
        "UPDATE time_entries
         SET start_time = ?1, end_time = ?2
         WHERE id = ?3",
    )
    .bind(start_trimmed)
    .bind(end_trimmed)
    .bind(id)
    .execute(pool)
    .await
    .map_err(|e| format!("Erro ao atualizar intervalo: {e}"))?;

    sqlx::query_as::<_, TimeEntry>(
        "SELECT id, work_day_id, start_time, end_time, created_at, updated_at
         FROM time_entries
         WHERE id = ?1",
    )
    .bind(id)
    .fetch_one(pool)
    .await
    .map_err(|e| format!("Erro ao carregar intervalo atualizado: {e}"))
}

pub async fn delete_time_entry(pool: &SqlitePool, id: &str) -> Result<(), String> {
    sqlx::query("DELETE FROM time_entries WHERE id = ?1")
        .bind(id)
        .execute(pool)
        .await
        .map_err(|e| format!("Erro ao remover intervalo: {e}"))?;

    Ok(())
}
