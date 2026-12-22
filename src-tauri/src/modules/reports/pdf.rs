use pdf_writer::{Content, Finish, Name, Pdf, Rect, Ref, Str, TextStr};

use crate::modules::schedules::models::ScheduleDetails;

const PAGE_WIDTH: f32 = 595.28; // A4 width in pt
const PAGE_HEIGHT: f32 = 841.89; // A4 height in pt
const MARGIN_X: f32 = 28.0;
const MARGIN_TOP: f32 = 24.0;
const FOOTER_LIMIT_Y: f32 = 38.0;

const DATE_COL_WIDTH: f32 = 64.0;
const TOTAL_COL_WIDTH: f32 = 116.0;
const INTERVALS_X: f32 = MARGIN_X + DATE_COL_WIDTH;
const INTERVALS_MAX_WIDTH: f32 = PAGE_WIDTH - MARGIN_X * 2.0 - DATE_COL_WIDTH - TOTAL_COL_WIDTH - 8.0;

const LINE_HEIGHT_INTERVAL: f32 = 11.0;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ReportInterval {
    pub start: String,
    pub end: String,
    pub duration_minutes: i64,
    pub duration_label: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ReportDay {
    pub date: String,
    pub date_label: String,
    pub intervals: Vec<ReportInterval>,
    pub total_minutes: i64,
    pub total_label: String,
    pub effective_goal_minutes: i64,
}

#[derive(Debug, Clone, PartialEq)]
pub struct ReportData {
    pub schedule_title: String,
    pub accent_rgb: (f32, f32, f32),
    pub period_label: String,
    pub generated_at_label: String,
    pub days: Vec<ReportDay>,
    pub total_days: usize,
    pub total_minutes: i64,
    pub total_label: String,
    pub total_goal_minutes: i64,
    pub balance_minutes: i64,
    pub balance_label: String,
    pub has_goal: bool,
}

#[derive(Debug, Clone)]
pub struct GeneratedPdf {
    pub bytes: Vec<u8>,
    #[allow(dead_code)]
    pub page_count: usize,
}

fn validate_iso_date(date: &str) -> Result<(), String> {
    let bytes = date.as_bytes();
    if bytes.len() != 10 || bytes[4] != b'-' || bytes[7] != b'-' {
        return Err(format!("Data inválida: {date}. Use o formato YYYY-MM-DD."));
    }
    let year: u32 = date[0..4]
        .parse()
        .map_err(|_| format!("Ano inválido na data: {date}."))?;
    let month: u32 = date[5..7]
        .parse()
        .map_err(|_| format!("Mês inválido na data: {date}."))?;
    let day: u32 = date[8..10]
        .parse()
        .map_err(|_| format!("Dia inválido na data: {date}."))?;

    if !(1..=12).contains(&month) || day < 1 || day > days_in_month(year, month) {
        return Err(format!("Data inválida: {date}."));
    }
    Ok(())
}

fn days_in_month(year: u32, month: u32) -> u32 {
    let leap = year.is_multiple_of(4) && (!year.is_multiple_of(100) || year.is_multiple_of(400));
    match month {
        2 if leap => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    }
}

fn format_date_br(iso_date: &str) -> String {
    if iso_date.len() == 10 && iso_date.as_bytes()[4] == b'-' && iso_date.as_bytes()[7] == b'-' {
        format!("{}/{}/{}", &iso_date[8..10], &iso_date[5..7], &iso_date[0..4])
    } else {
        iso_date.to_string()
    }
}

fn parse_time_to_minutes(time: &str) -> Option<i64> {
    let bytes = time.as_bytes();
    if bytes.len() != 5 || bytes[2] != b':' {
        return None;
    }
    let hours: i64 = time[0..2].parse().ok()?;
    let minutes: i64 = time[3..5].parse().ok()?;
    if !(0..=23).contains(&hours) || !(0..=59).contains(&minutes) {
        return None;
    }
    Some(hours * 60 + minutes)
}

pub fn format_duration(total_minutes: i64) -> String {
    let abs = total_minutes.abs();
    let hours = abs / 60;
    let minutes = abs % 60;
    if hours == 0 {
        format!("{minutes}min")
    } else if minutes == 0 {
        format!("{hours}h")
    } else {
        format!("{hours}h {minutes}min")
    }
}

fn format_int_pt_br(value: i64) -> String {
    let digits = value.abs().to_string();
    let len = digits.len();
    let mut out = String::with_capacity(len + len / 3);
    for (i, ch) in digits.chars().enumerate() {
        if i > 0 && (len - i).is_multiple_of(3) {
            out.push('.');
        }
        out.push(ch);
    }
    out
}

pub fn format_duration_with_minutes(total_minutes: i64) -> String {
    let abs = total_minutes.abs();
    if abs < 60 {
        format!("{abs} min")
    } else {
        format!("{} ({} min)", format_duration(abs), format_int_pt_br(abs))
    }
}

fn parse_hex_color(color: Option<&str>) -> (f32, f32, f32) {
    let default = (95.0 / 255.0, 61.0 / 255.0, 196.0 / 255.0); // #5f3dc4
    let Some(raw) = color else {
        return default;
    };
    let trimmed = raw.trim().strip_prefix('#').unwrap_or("");
    let parsed = match trimmed.len() {
        3 => {
            let r = u8::from_str_radix(&trimmed[0..1], 16).ok().map(|v| v * 17);
            let g = u8::from_str_radix(&trimmed[1..2], 16).ok().map(|v| v * 17);
            let b = u8::from_str_radix(&trimmed[2..3], 16).ok().map(|v| v * 17);
            r.zip(g).zip(b).map(|((r, g), b)| (r, g, b))
        }
        6 => {
            let r = u8::from_str_radix(&trimmed[0..2], 16).ok();
            let g = u8::from_str_radix(&trimmed[2..4], 16).ok();
            let b = u8::from_str_radix(&trimmed[4..6], 16).ok();
            r.zip(g).zip(b).map(|((r, g), b)| (r, g, b))
        }
        _ => None,
    };

    match parsed {
        Some((r, g, b)) => (r as f32 / 255.0, g as f32 / 255.0, b as f32 / 255.0),
        None => default,
    }
}

pub fn build_report_data(
    details: &ScheduleDetails,
    start_date: Option<&str>,
    end_date: Option<&str>,
    generated_at: Option<&str>,
) -> Result<ReportData, String> {
    let clean_start = start_date.map(str::trim).filter(|s| !s.is_empty());
    let clean_end = end_date.map(str::trim).filter(|s| !s.is_empty());

    if let Some(s) = clean_start {
        validate_iso_date(s)?;
    }
    if let Some(e) = clean_end {
        validate_iso_date(e)?;
    }
    if let (Some(s), Some(e)) = (clean_start, clean_end)
        && e < s
    {
        return Err("A data final deve ser igual ou posterior à data inicial.".to_string());
    }

    let mut filtered_days: Vec<_> = details
        .days
        .iter()
        .filter(|day| {
            if let Some(s) = clean_start
                && day.date.as_str() < s
            {
                return false;
            }
            if let Some(e) = clean_end
                && day.date.as_str() > e
            {
                return false;
            }
            true
        })
        .collect();

    filtered_days.sort_by(|a, b| a.date.cmp(&b.date));

    if filtered_days.is_empty() {
        return Err("Nenhum dia encontrado no período selecionado.".to_string());
    }

    let mut total_minutes = 0_i64;
    let mut total_goal_minutes = 0_i64;
    let mut days = Vec::with_capacity(filtered_days.len());

    for day in filtered_days {
        let effective_goal = day
            .custom_goal_minutes
            .unwrap_or(details.schedule.default_goal_minutes);
        total_goal_minutes += effective_goal;

        let mut sorted_intervals = day.intervals.clone();
        sorted_intervals.sort_by(|a, b| a.start_time.cmp(&b.start_time));

        let mut day_minutes = 0_i64;
        let mut intervals = Vec::with_capacity(sorted_intervals.len());

        for entry in sorted_intervals {
            let duration = match (
                parse_time_to_minutes(&entry.start_time),
                parse_time_to_minutes(&entry.end_time),
            ) {
                (Some(s), Some(e)) if e > s => e - s,
                _ => 0,
            };
            day_minutes += duration;
            intervals.push(ReportInterval {
                start: entry.start_time,
                end: entry.end_time,
                duration_minutes: duration,
                duration_label: format_duration(duration),
            });
        }

        total_minutes += day_minutes;
        days.push(ReportDay {
            date_label: format_date_br(&day.date),
            date: day.date.clone(),
            intervals,
            total_minutes: day_minutes,
            total_label: format_duration_with_minutes(day_minutes),
            effective_goal_minutes: effective_goal,
        });
    }

    let has_goal = total_goal_minutes > 0;
    let balance_minutes = total_minutes - total_goal_minutes;
    let balance_label = if !has_goal {
        String::new()
    } else if balance_minutes > 0 {
        format!("+{} acima da meta", format_duration_with_minutes(balance_minutes))
    } else if balance_minutes < 0 {
        format!("-{} abaixo da meta", format_duration_with_minutes(balance_minutes))
    } else {
        "0 min (na meta)".to_string()
    };

    let period_label = match (clean_start, clean_end) {
        (Some(s), Some(e)) => format!("{} – {}", format_date_br(s), format_date_br(e)),
        (Some(s), None) => format!("A partir de {}", format_date_br(s)),
        (None, Some(e)) => format!("Até {}", format_date_br(e)),
        (None, None) => format!(
            "{} – {}",
            days.first().map(|d| d.date_label.as_str()).unwrap_or(""),
            days.last().map(|d| d.date_label.as_str()).unwrap_or("")
        ),
    };

    let generated_at_label = generated_at
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("")
        .to_string();

    Ok(ReportData {
        schedule_title: details.schedule.title.clone(),
        accent_rgb: parse_hex_color(details.schedule.color.as_deref()),
        period_label,
        generated_at_label,
        total_days: days.len(),
        days,
        total_minutes,
        total_label: format_duration_with_minutes(total_minutes),
        total_goal_minutes,
        balance_minutes,
        balance_label,
        has_goal,
    })
}

fn encode_win_ansi(text: &str) -> Vec<u8> {
    let mut bytes = Vec::with_capacity(text.len());
    for ch in text.chars() {
        let code = ch as u32;
        if (0x20..=0x7E).contains(&code) || (0xA0..=0xFF).contains(&code) {
            bytes.push(code as u8);
        } else {
            let mapped = match ch {
                '•' => 0x95,
                '–' => 0x96,
                '—' => 0x97,
                '…' => 0x85,
                '‘' => 0x91,
                '’' => 0x92,
                '“' => 0x93,
                '”' => 0x94,
                _ => b'?',
            };
            bytes.push(mapped);
        }
    }
    bytes
}

/// Approximate Helvetica / Helvetica-Bold character widths in 1/1000 em units.
fn char_width_em(ch: char, bold: bool) -> f32 {
    let base = match ch {
        'á' | 'à' | 'â' | 'ã' | 'ä' => 'a',
        'Á' | 'À' | 'Â' | 'Ã' | 'Ä' => 'A',
        'é' | 'è' | 'ê' | 'ë' => 'e',
        'É' | 'È' | 'Ê' | 'Ë' => 'E',
        'í' | 'ì' | 'î' | 'ï' => 'i',
        'Í' | 'Ì' | 'Î' | 'Ï' => 'I',
        'ó' | 'ò' | 'ô' | 'õ' | 'ö' => 'o',
        'Ó' | 'Ò' | 'Ô' | 'Õ' | 'Ö' => 'O',
        'ú' | 'ù' | 'û' | 'ü' => 'u',
        'Ú' | 'Ù' | 'Û' | 'Ü' => 'U',
        'ç' => 'c',
        'Ç' => 'C',
        other => other,
    };

    let regular = match base {
        ' ' | '!' | '.' | ',' | ':' | ';' | '|' | 'i' | 'l' | '\'' => 278.0,
        '(' | ')' | '[' | ']' | '-' | '/' | 'f' | 'j' | 'r' | 't' => 333.0,
        '•' => 350.0,
        's' | 'c' | 'k' | 'v' | 'x' | 'z' => 500.0,
        '–' | '0'..='9' | 'a' | 'b' | 'd' | 'e' | 'g' | 'h' | 'n' | 'o' | 'p' | 'q' | 'u' | 'y' => {
            556.0
        }
        '+' | '=' => 584.0,
        'A' | 'B' | 'E' | 'F' | 'K' | 'P' | 'S' | 'V' | 'X' | 'Y' | 'Z' => 667.0,
        'C' | 'D' | 'H' | 'N' | 'R' | 'U' => 722.0,
        'G' | 'O' | 'Q' => 778.0,
        'm' | 'M' => 833.0,
        'w' => 722.0,
        'W' => 944.0,
        'I' | 'J' => 333.0,
        'L' | 'T' => 580.0,
        '—' | '…' => 1000.0,
        _ => 556.0,
    };

    if bold { regular * 1.04 } else { regular }
}

pub(crate) fn measure_text(text: &str, font_size: f32, bold: bool) -> f32 {
    let units: f32 = text.chars().map(|ch| char_width_em(ch, bold)).sum();
    (units / 1000.0) * font_size
}

/// Corta o texto com "…" para que não ultrapasse `max_width`.
pub(crate) fn fit_text_to_width(text: &str, max_width: f32, font_size: f32, bold: bool) -> String {
    if measure_text(text, font_size, bold) <= max_width {
        return text.to_string();
    }
    let mut fitted = String::new();
    for ch in text.chars() {
        let candidate = format!("{fitted}{ch}…");
        if measure_text(&candidate, font_size, bold) > max_width {
            break;
        }
        fitted.push(ch);
    }
    format!("{}…", fitted.trim_end())
}

#[derive(Clone)]
struct Span {
    text: String,
    color: (f32, f32, f32),
    bold: bool,
}

fn draw_text(
    content: &mut Content,
    x: f32,
    y: f32,
    font_size: f32,
    bold: bool,
    color: (f32, f32, f32),
    text: &str,
) {
    let encoded = encode_win_ansi(text);
    content.save_state();
    content.set_fill_rgb(color.0, color.1, color.2);
    content.begin_text();
    content.set_font(if bold { Name(b"F2") } else { Name(b"F1") }, font_size);
    content.next_line(x, y);
    content.show(Str(&encoded));
    content.end_text();
    content.restore_state();
}

fn draw_text_right(
    content: &mut Content,
    right_x: f32,
    y: f32,
    font_size: f32,
    bold: bool,
    color: (f32, f32, f32),
    text: &str,
) {
    let width = measure_text(text, font_size, bold);
    draw_text(content, right_x - width, y, font_size, bold, color, text);
}

fn draw_spans(content: &mut Content, start_x: f32, y: f32, font_size: f32, spans: &[Span]) {
    let mut x = start_x;
    for span in spans {
        draw_text(content, x, y, font_size, span.bold, span.color, &span.text);
        x += measure_text(&span.text, font_size, span.bold);
    }
}

fn draw_hline(content: &mut Content, x1: f32, x2: f32, y: f32, width: f32, color: (f32, f32, f32)) {
    content.save_state();
    content.set_stroke_rgb(color.0, color.1, color.2);
    content.set_line_width(width);
    content.move_to(x1, y);
    content.line_to(x2, y);
    content.stroke();
    content.restore_state();
}

fn draw_rect(content: &mut Content, x: f32, y: f32, w: f32, h: f32, color: (f32, f32, f32)) {
    content.save_state();
    content.set_fill_rgb(color.0, color.1, color.2);
    content.rect(x, y, w, h);
    content.fill_nonzero();
    content.restore_state();
}

fn wrap_interval_lines(day: &ReportDay, font_size: f32) -> Vec<Vec<Span>> {
    let text_color = (31.0 / 255.0, 41.0 / 255.0, 55.0 / 255.0);
    let muted_color = (107.0 / 255.0, 114.0 / 255.0, 128.0 / 255.0);
    let sep_color = (156.0 / 255.0, 163.0 / 255.0, 175.0 / 255.0);

    if day.intervals.is_empty() {
        return vec![vec![Span {
            text: "Nenhum intervalo registrado".to_string(),
            color: sep_color,
            bold: false,
        }]];
    }

    let sep_text = " • ";
    let sep_width = measure_text(sep_text, font_size, false);

    let mut lines: Vec<Vec<Span>> = Vec::new();
    let mut current_line: Vec<Span> = Vec::new();
    let mut current_width = 0.0_f32;

    for interval in &day.intervals {
        let range_text = format!("{}-{} ", interval.start, interval.end);
        let dur_text = format!("({})", interval.duration_label);
        let item_width =
            measure_text(&range_text, font_size, false) + measure_text(&dur_text, font_size, false);

        if !current_line.is_empty() && current_width + sep_width + item_width > INTERVALS_MAX_WIDTH
        {
            lines.push(current_line);
            current_line = Vec::new();
            current_width = 0.0;
        }

        if !current_line.is_empty() {
            current_line.push(Span {
                text: sep_text.to_string(),
                color: sep_color,
                bold: false,
            });
            current_width += sep_width;
        }

        current_line.push(Span {
            text: range_text,
            color: text_color,
            bold: false,
        });
        current_line.push(Span {
            text: dur_text,
            color: muted_color,
            bold: false,
        });
        current_width += item_width;
    }

    if !current_line.is_empty() {
        lines.push(current_line);
    }

    lines
}

pub fn generate_schedule_report_pdf(report: &ReportData) -> GeneratedPdf {
    let color_heading = (17.0 / 255.0, 24.0 / 255.0, 39.0 / 255.0);
    let color_total = (55.0 / 255.0, 65.0 / 255.0, 81.0 / 255.0);
    let color_muted = (107.0 / 255.0, 114.0 / 255.0, 128.0 / 255.0);
    let color_light = (156.0 / 255.0, 163.0 / 255.0, 175.0 / 255.0);
    let color_divider = (209.0 / 255.0, 213.0 / 255.0, 219.0 / 255.0);
    let color_row_border = (229.0 / 255.0, 231.0 / 255.0, 235.0 / 255.0);
    let color_summary_bg = (248.0 / 255.0, 249.0 / 255.0, 250.0 / 255.0);
    let color_positive = (43.0 / 255.0, 138.0 / 255.0, 62.0 / 255.0);
    let color_negative = (201.0 / 255.0, 42.0 / 255.0, 42.0 / 255.0);

    let right_edge = PAGE_WIDTH - MARGIN_X;
    let mut pages: Vec<Content> = Vec::new();
    let mut content = Content::new();
    let mut y = PAGE_HEIGHT - MARGIN_TOP;

    // Cabeçalho institucional na primeira página
    let header_height = 25.0;
    draw_rect(
        &mut content,
        MARGIN_X,
        y - header_height,
        3.0,
        header_height,
        report.accent_rgb,
    );
    draw_text(
        &mut content,
        MARGIN_X + 9.0,
        y - 7.5,
        7.5,
        false,
        color_muted,
        "QUILLVORE • RELATÓRIO",
    );
    let period_line = format!("Período: {}", report.period_label);
    let emitted_line = if report.generated_at_label.is_empty() {
        String::new()
    } else {
        format!("Emitido em: {}", report.generated_at_label)
    };
    let metadata_width =
        measure_text(&period_line, 8.0, false).max(measure_text(&emitted_line, 8.0, false));
    let title_x = MARGIN_X + 9.0;
    let title_max_width = right_edge - metadata_width - 12.0 - title_x;
    let header_title = fit_text_to_width(&report.schedule_title, title_max_width, 13.0, true);
    draw_text(
        &mut content,
        title_x,
        y - 21.5,
        13.0,
        true,
        color_heading,
        &header_title,
    );

    draw_text_right(
        &mut content,
        right_edge,
        y - 8.5,
        8.0,
        false,
        color_muted,
        &period_line,
    );
    if !emitted_line.is_empty() {
        draw_text_right(
            &mut content,
            right_edge,
            y - 19.5,
            8.0,
            false,
            color_muted,
            &emitted_line,
        );
    }

    y -= header_height + 8.0;
    draw_hline(&mut content, MARGIN_X, right_edge, y, 0.9, color_divider);
    y -= 4.0;

    // Lista compacta de dias (1 linha por dia quando cabe)
    for day in &report.days {
        let interval_lines = wrap_interval_lines(day, 8.0);
        let row_height = 4.0 + (interval_lines.len() as f32) * LINE_HEIGHT_INTERVAL + 3.0;

        if y - row_height < FOOTER_LIMIT_Y {
            pages.push(content);
            content = Content::new();
            y = PAGE_HEIGHT - MARGIN_TOP;
        }

        let baseline_y = y - 11.0;

        draw_text(
            &mut content,
            MARGIN_X,
            baseline_y,
            8.5,
            true,
            color_heading,
            &day.date_label,
        );

        for (line_idx, spans) in interval_lines.iter().enumerate() {
            let line_y = baseline_y - (line_idx as f32) * LINE_HEIGHT_INTERVAL;
            draw_spans(&mut content, INTERVALS_X, line_y, 8.0, spans);
        }

        let day_total_text = format!("Total: {}", day.total_label);
        draw_text_right(
            &mut content,
            right_edge,
            baseline_y,
            8.0,
            true,
            color_total,
            &day_total_text,
        );

        y -= row_height;
        draw_hline(&mut content, MARGIN_X, right_edge, y, 0.5, color_row_border);
    }

    // Bloco de resumo final (Total + Saldo condicional)
    let summary_height = if report.has_goal { 38.0 } else { 24.0 };
    if y - 10.0 - summary_height < FOOTER_LIMIT_Y {
        pages.push(content);
        content = Content::new();
        y = PAGE_HEIGHT - MARGIN_TOP;
    } else {
        y -= 10.0;
    }

    let box_bottom = y - summary_height;
    draw_rect(
        &mut content,
        MARGIN_X,
        box_bottom,
        right_edge - MARGIN_X,
        summary_height,
        color_summary_bg,
    );
    draw_rect(
        &mut content,
        MARGIN_X,
        box_bottom,
        3.0,
        summary_height,
        report.accent_rgb,
    );

    let total_summary = format!("Total: {}", report.total_label);
    let days_summary = if report.total_days == 1 {
        "1 dia".to_string()
    } else {
        format!("{} dias", report.total_days)
    };
    draw_text(
        &mut content,
        MARGIN_X + 10.0,
        y - 14.5,
        9.5,
        true,
        color_heading,
        &total_summary,
    );
    draw_text_right(
        &mut content,
        right_edge - 10.0,
        y - 14.5,
        8.0,
        false,
        color_muted,
        &days_summary,
    );

    if report.has_goal {
        let balance_summary = format!("Saldo: {}", report.balance_label);
        let goal_summary = format!(
            "Meta: {}",
            format_duration_with_minutes(report.total_goal_minutes)
        );
        let balance_color = if report.balance_minutes >= 0 {
            color_positive
        } else {
            color_negative
        };
        draw_text(
            &mut content,
            MARGIN_X + 10.0,
            y - 29.0,
            9.0,
            true,
            balance_color,
            &balance_summary,
        );
        draw_text_right(
            &mut content,
            right_edge - 10.0,
            y - 29.0,
            8.0,
            false,
            color_muted,
            &goal_summary,
        );
    }

    pages.push(content);

    // Rodapé em todas as páginas ("Página X de Y")
    let total_pages = pages.len();
    for (idx, page_content) in pages.iter_mut().enumerate() {
        draw_hline(page_content, MARGIN_X, right_edge, 26.0, 0.5, color_row_border);
        draw_text(page_content, MARGIN_X, 15.0, 7.5, false, color_light, "QuillVore");
        let page_label = format!("Página {} de {}", idx + 1, total_pages);
        draw_text_right(
            page_content,
            right_edge,
            15.0,
            7.5,
            false,
            color_light,
            &page_label,
        );
    }

    // Monta o documento PDF final via pdf-writer
    let mut pdf = Pdf::new();
    let catalog_id = Ref::new(1);
    let page_tree_id = Ref::new(2);
    let font_regular_id = Ref::new(3);
    let font_bold_id = Ref::new(4);
    let info_id = Ref::new(5);

    let mut next_id = 6;
    let mut page_ids = Vec::with_capacity(total_pages);
    let mut content_ids = Vec::with_capacity(total_pages);
    for _ in 0..total_pages {
        page_ids.push(Ref::new(next_id));
        next_id += 1;
        content_ids.push(Ref::new(next_id));
        next_id += 1;
    }

    pdf.catalog(catalog_id).pages(page_tree_id);
    pdf.pages(page_tree_id)
        .kids(page_ids.iter().copied())
        .count(total_pages as i32);

    let doc_title = format!("Relatório - {}", report.schedule_title);
    pdf.document_info(info_id)
        .title(TextStr(&doc_title))
        .author(TextStr("QuillVore"))
        .creator(TextStr("QuillVore"));

    pdf.type1_font(font_regular_id)
        .base_font(Name(b"Helvetica"))
        .encoding_predefined(Name(b"WinAnsiEncoding"));

    pdf.type1_font(font_bold_id)
        .base_font(Name(b"Helvetica-Bold"))
        .encoding_predefined(Name(b"WinAnsiEncoding"));

    for (i, page_content) in pages.into_iter().enumerate() {
        let mut page = pdf.page(page_ids[i]);
        page.parent(page_tree_id);
        page.media_box(Rect::new(0.0, 0.0, PAGE_WIDTH, PAGE_HEIGHT));
        page.contents(content_ids[i]);
        let mut resources = page.resources();
        let mut fonts = resources.fonts();
        fonts.pair(Name(b"F1"), font_regular_id);
        fonts.pair(Name(b"F2"), font_bold_id);
        fonts.finish();
        resources.finish();
        page.finish();

        pdf.stream(content_ids[i], &page_content.finish());
    }

    GeneratedPdf {
        bytes: pdf.finish(),
        page_count: total_pages,
    }
}
