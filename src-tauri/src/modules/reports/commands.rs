use serde::Serialize;
use tauri::{AppHandle, State};
use tauri_plugin_opener::OpenerExt;

use crate::core::database::DbState;
use crate::modules::schedules::repository as schedules_repo;

use super::pdf::{build_report_data, generate_schedule_report_pdf};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportReportResult {
    /// Preenchido quando o PDF foi salvo, mas o leitor padrão não pôde ser aberto.
    pub open_error: Option<String>,
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn export_schedule_report_pdf(
    app: AppHandle,
    state: State<'_, DbState>,
    schedule_id: String,
    start_date: Option<String>,
    end_date: Option<String>,
    output_path: String,
    generated_at: Option<String>,
    open_after_save: bool,
) -> Result<ExportReportResult, String> {
    let trimmed_path = output_path.trim();
    if trimmed_path.is_empty() {
        return Err("Caminho do arquivo inválido.".to_string());
    }

    let details = schedules_repo::get_schedule_details(&state.pool, &schedule_id).await?;
    let report = build_report_data(
        &details,
        start_date.as_deref(),
        end_date.as_deref(),
        generated_at.as_deref(),
    )?;
    let generated = generate_schedule_report_pdf(&report);

    std::fs::write(trimmed_path, &generated.bytes)
        .map_err(|e| format!("Falha ao salvar arquivo PDF em {trimmed_path}: {e}"))?;

    let open_error = if open_after_save {
        app.opener()
            .open_path(trimmed_path, None::<&str>)
            .err()
            .map(|e| e.to_string())
    } else {
        None
    };

    Ok(ExportReportResult { open_error })
}
