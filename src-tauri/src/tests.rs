use crate::core::database::create_test_pool;
use crate::modules::reports::pdf::{
    build_report_data, fit_text_to_width, generate_schedule_report_pdf, measure_text,
};
use crate::modules::schedules::repository as schedules_repo;
use crate::modules::time_entries::repository as time_entries_repo;
use crate::modules::work_days::repository as work_days_repo;

#[tokio::test]
async fn cascade_delete_removes_work_days_and_time_entries() {
    let pool = create_test_pool().await;

    let schedule = schedules_repo::create_schedule(
        &pool,
        "Estudo Rust",
        120,
        Some("BookOpen".into()),
        Some("#6D5CB9".into()),
    )
    .await
    .expect("deveria criar cronograma");

    let day = work_days_repo::create_work_day(&pool, &schedule.id, "2026-12-06", None)
        .await
        .expect("deveria criar dia");

    time_entries_repo::create_time_entry(&pool, &day.id, "08:30", "10:00")
        .await
        .expect("deveria criar intervalo");

    schedules_repo::delete_schedule(&pool, &schedule.id)
        .await
        .expect("deveria deletar cronograma");

    let remaining_days: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM work_days")
        .fetch_one(&pool)
        .await
        .unwrap();
    let remaining_entries: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM time_entries")
        .fetch_one(&pool)
        .await
        .unwrap();

    assert_eq!(remaining_days.0, 0, "ON DELETE CASCADE deve apagar work_days");
    assert_eq!(
        remaining_entries.0, 0,
        "ON DELETE CASCADE deve apagar time_entries"
    );
}

#[tokio::test]
async fn work_day_date_is_unique_per_schedule_but_allowed_across_schedules() {
    let pool = create_test_pool().await;

    let sched_a = schedules_repo::create_schedule(&pool, "Cronograma A", 120, None, None)
        .await
        .unwrap();
    let sched_b = schedules_repo::create_schedule(&pool, "Cronograma B", 60, None, None)
        .await
        .unwrap();

    work_days_repo::create_work_day(&pool, &sched_a.id, "2026-12-06", None)
        .await
        .expect("primeira criação na data deve funcionar");

    let duplicate = work_days_repo::create_work_day(&pool, &sched_a.id, "2026-12-06", None).await;
    assert!(
        duplicate.is_err(),
        "não deve permitir duas entradas da mesma data no mesmo cronograma"
    );

    let same_date_other_schedule =
        work_days_repo::create_work_day(&pool, &sched_b.id, "2026-12-06", None).await;
    assert!(
        same_date_other_schedule.is_ok(),
        "mesma data em outro cronograma deve ser permitida"
    );
}

#[tokio::test]
async fn work_day_goal_distinguishes_inherit_none_zero_and_custom_value() {
    let pool = create_test_pool().await;

    let schedule = schedules_repo::create_schedule(&pool, "Projeto", 120, None, None)
        .await
        .unwrap();
    let day = work_days_repo::create_work_day(&pool, &schedule.id, "2026-12-06", None)
        .await
        .unwrap();
    assert_eq!(day.custom_goal_minutes, None);

    // 0 desativa a meta especificamente naquele dia (não deve virar None)
    let no_goal_day = work_days_repo::update_work_day_goal(&pool, &day.id, Some(0))
        .await
        .unwrap();
    assert_eq!(no_goal_day.custom_goal_minutes, Some(0));

    // Valor positivo sobrescreve a meta padrão
    let custom_day = work_days_repo::update_work_day_goal(&pool, &day.id, Some(180))
        .await
        .unwrap();
    assert_eq!(custom_day.custom_goal_minutes, Some(180));

    // None restaura herança da meta padrão do cronograma
    let inherited_day = work_days_repo::update_work_day_goal(&pool, &day.id, None)
        .await
        .unwrap();
    assert_eq!(inherited_day.custom_goal_minutes, None);
}

#[tokio::test]
async fn time_entry_enforces_range_and_prevents_overlap_while_allowing_touching_and_self_edit() {
    let pool = create_test_pool().await;

    let schedule = schedules_repo::create_schedule(&pool, "Foco", 120, None, None)
        .await
        .unwrap();
    let day = work_days_repo::create_work_day(&pool, &schedule.id, "2026-12-06", None)
        .await
        .unwrap();

    // Horários inválidos e invertidos devem falhar
    assert!(time_entries_repo::create_time_entry(&pool, &day.id, "10:00", "10:00").await.is_err());
    assert!(time_entries_repo::create_time_entry(&pool, &day.id, "11:00", "10:00").await.is_err());
    assert!(time_entries_repo::create_time_entry(&pool, &day.id, "25:00", "23:59").await.is_err());

    let first = time_entries_repo::create_time_entry(&pool, &day.id, "08:30", "10:00")
        .await
        .unwrap();

    // Sobreposição parcial deve falhar
    assert!(
        time_entries_repo::create_time_entry(&pool, &day.id, "09:30", "10:30")
            .await
            .is_err()
    );

    // Intervalo encostado (10:00–11:00) deve ser permitido
    let second = time_entries_repo::create_time_entry(&pool, &day.id, "10:00", "11:00")
        .await
        .expect("intervalos encostados sem sobreposição devem ser aceitos");

    // Editar o próprio intervalo sobrepondo a faixa anterior dele mesmo deve funcionar
    let updated = time_entries_repo::update_time_entry(&pool, &first.id, "08:00", "09:45")
        .await
        .expect("editar o próprio intervalo não deve conflitar consigo mesmo");
    assert_eq!(updated.start_time, "08:00");
    assert_eq!(updated.end_time, "09:45");

    // Mas expandir invadindo o segundo intervalo (10:00–11:00) deve falhar
    assert!(
        time_entries_repo::update_time_entry(&pool, &first.id, "08:00", "10:15")
            .await
            .is_err()
    );

    // Conferir carregamento agregado ordenado em get_schedule_details
    let details = schedules_repo::get_schedule_details(&pool, &schedule.id)
        .await
        .unwrap();
    assert_eq!(details.days.len(), 1);
    assert_eq!(details.days[0].intervals.len(), 2);
    assert_eq!(details.days[0].intervals[0].id, first.id);
    assert_eq!(details.days[0].intervals[1].id, second.id);
}

#[tokio::test]
async fn updated_at_trigger_updates_timestamp_without_recursion() {
    let pool = create_test_pool().await;

    let schedule = schedules_repo::create_schedule(&pool, "Original", 60, None, None)
        .await
        .unwrap();

    // Força updated_at antigo para validar que o trigger AFTER UPDATE realmente o altera
    sqlx::query("UPDATE schedules SET updated_at = 1000 WHERE id = ?1")
        .bind(&schedule.id)
        .execute(&pool)
        .await
        .unwrap();

    let updated = schedules_repo::update_schedule(&pool, &schedule.id, "Renomeado", 90, None, None)
        .await
        .unwrap();

    assert!(
        updated.updated_at > 1000,
        "trigger AFTER UPDATE deve atualizar updated_at automaticamente"
    );
}

#[tokio::test]
async fn report_filters_period_orders_chronologically_and_computes_goal_balance() {
    let pool = create_test_pool().await;

    let schedule = schedules_repo::create_schedule(
        &pool,
        "IntegraNotas - Outubro",
        180,
        None,
        Some("#5f3dc4".into()),
    )
    .await
    .unwrap();

    // Cria 3 dias fora de ordem para garantir ordenação cronológica crescente no relatório
    let day_15 = work_days_repo::create_work_day(&pool, &schedule.id, "2026-10-15", Some(0))
        .await
        .unwrap();
    let day_01 = work_days_repo::create_work_day(&pool, &schedule.id, "2026-10-01", None)
        .await
        .unwrap();
    let day_10 = work_days_repo::create_work_day(&pool, &schedule.id, "2026-10-10", Some(240))
        .await
        .unwrap();

    time_entries_repo::create_time_entry(&pool, &day_01.id, "09:00", "12:00")
        .await
        .unwrap(); // 180 min
    time_entries_repo::create_time_entry(&pool, &day_10.id, "10:00", "13:00")
        .await
        .unwrap(); // 180 min
    time_entries_repo::create_time_entry(&pool, &day_10.id, "14:00", "16:30")
        .await
        .unwrap(); // 150 min -> total dia 10 = 330 min
    time_entries_repo::create_time_entry(&pool, &day_15.id, "08:00", "09:00")
        .await
        .unwrap(); // 60 min (fora do filtro 01..10)

    let details = schedules_repo::get_schedule_details(&pool, &schedule.id)
        .await
        .unwrap();

    // Período invertido e período sem dias devem falhar explicitamente
    assert!(build_report_data(&details, Some("2026-10-20"), Some("2026-10-01"), None).is_err());
    assert!(build_report_data(&details, Some("2026-11-01"), Some("2026-11-30"), None).is_err());

    // Filtra apenas 01/10 até 10/10 -> ignora dia 15/10
    let report = build_report_data(
        &details,
        Some("2026-10-01"),
        Some("2026-10-10"),
        Some("07/12/2026 12:55"),
    )
    .expect("relatório filtrado deve ser gerado");

    assert_eq!(report.total_days, 2);
    assert_eq!(report.days[0].date, "2026-10-01");
    assert_eq!(report.days[1].date, "2026-10-10");
    assert_eq!(report.total_minutes, 510);
    assert_eq!(report.total_goal_minutes, 180 + 240);
    assert_eq!(report.balance_minutes, 90);
    assert!(report.has_goal);
    assert_eq!(report.balance_label, "+1h 30min (90 min) acima da meta");

    // Filtrando apenas o dia 15/10 (custom_goal_minutes = 0) -> sem meta no período
    let no_goal_report = build_report_data(&details, Some("2026-10-15"), Some("2026-10-15"), None)
        .expect("dia sem meta deve gerar relatório sem saldo");
    assert!(!no_goal_report.has_goal);
    assert_eq!(no_goal_report.total_minutes, 60);
    assert_eq!(no_goal_report.balance_label, "");
}

#[tokio::test]
async fn report_pdf_fits_full_31_day_month_on_single_page_and_paginates_larger_ranges() {
    let pool = create_test_pool().await;

    let schedule = schedules_repo::create_schedule(&pool, "Mês Completo", 360, None, None)
        .await
        .unwrap();

    for day_num in 1..=31 {
        let date = format!("2026-10-{day_num:02}");
        let wd = work_days_repo::create_work_day(&pool, &schedule.id, &date, None)
            .await
            .unwrap();
        time_entries_repo::create_time_entry(&pool, &wd.id, "09:00", "11:50")
            .await
            .unwrap();
        time_entries_repo::create_time_entry(&pool, &wd.id, "12:00", "12:30")
            .await
            .unwrap();
        time_entries_repo::create_time_entry(&pool, &wd.id, "12:50", "16:30")
            .await
            .unwrap();
    }

    let details_month = schedules_repo::get_schedule_details(&pool, &schedule.id)
        .await
        .unwrap();
    let report_month =
        build_report_data(&details_month, None, None, Some("07/12/2026 12:55")).unwrap();
    let pdf_month = generate_schedule_report_pdf(&report_month);

    assert!(pdf_month.bytes.starts_with(b"%PDF-"));
    assert!(pdf_month.bytes.ends_with(b"%%EOF\n") || pdf_month.bytes.ends_with(b"%%EOF"));
    assert_eq!(
        pdf_month.page_count, 1,
        "1 mês cheio (31 dias com 3 intervalos/dia) deve caber em 1 única página A4"
    );

    // Adiciona mais 15 dias em novembro (46 dias ao todo) -> deve paginar automaticamente
    for day_num in 1..=15 {
        let date = format!("2026-11-{day_num:02}");
        let wd = work_days_repo::create_work_day(&pool, &schedule.id, &date, None)
            .await
            .unwrap();
        time_entries_repo::create_time_entry(&pool, &wd.id, "09:00", "12:00")
            .await
            .unwrap();
    }

    let details_multi = schedules_repo::get_schedule_details(&pool, &schedule.id)
        .await
        .unwrap();
    let report_multi =
        build_report_data(&details_multi, None, None, Some("07/12/2026 12:55")).unwrap();
    let pdf_multi = generate_schedule_report_pdf(&report_multi);

    assert!(
        pdf_multi.page_count >= 2,
        "46 dias devem quebrar automaticamente em múltiplas páginas"
    );
}

#[test]
fn report_header_title_is_truncated_so_it_never_overlaps_period_metadata() {
    // Títulos podem ter até 120 caracteres; o cabeçalho reserva a direita para "Período"/"Emitido em".
    let long_title = "Projeto de Integração de Notas Fiscais Eletrônicas — Cliente Ação & Companhia Ltda e Filiais";
    let max_width = 300.0;

    let fitted = fit_text_to_width(long_title, max_width, 13.0, true);
    assert!(fitted.ends_with('…'), "título truncado deve sinalizar o corte com reticências");
    assert!(
        measure_text(&fitted, 13.0, true) <= max_width,
        "título truncado não pode invadir a coluna de metadados"
    );

    let short_title = "IntegraNotas - Outubro";
    assert_eq!(
        fit_text_to_width(short_title, max_width, 13.0, true),
        short_title,
        "títulos que cabem não devem ser alterados"
    );
}

#[tokio::test]
async fn report_rejects_impossible_calendar_dates_but_accepts_leap_day() {
    let pool = create_test_pool().await;
    let schedule = schedules_repo::create_schedule(&pool, "Datas", 0, None, None)
        .await
        .unwrap();
    let wd = work_days_repo::create_work_day(&pool, &schedule.id, "2028-02-29", None)
        .await
        .unwrap();
    time_entries_repo::create_time_entry(&pool, &wd.id, "09:00", "10:00")
        .await
        .unwrap();
    let details = schedules_repo::get_schedule_details(&pool, &schedule.id)
        .await
        .unwrap();

    // Datas inexistentes no calendário devem ser recusadas como inválidas,
    // e não tratadas silenciosamente como um filtro sem resultados.
    for invalid in ["2026-02-31", "2026-02-29", "2026-04-31", "2100-02-29"] {
        let err = build_report_data(&details, Some(invalid), None, None).unwrap_err();
        assert!(err.starts_with("Data inválida"), "{invalid} deveria ser inválida, veio: {err}");
    }

    // 29/02 em ano bissexto é uma data real e precisa continuar filtrando normalmente.
    let report = build_report_data(&details, Some("2028-02-29"), Some("2028-02-29"), None).unwrap();
    assert_eq!(report.total_days, 1);
    assert_eq!(report.total_minutes, 60);
}
