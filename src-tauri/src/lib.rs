mod core;
mod modules;

#[cfg(test)]
mod tests;

use tauri::Manager;

use crate::core::database::{DbState, init_database};
use crate::modules::reports::commands as report_commands;
use crate::modules::schedules::commands as schedule_commands;
use crate::modules::time_entries::commands as time_entry_commands;
use crate::modules::work_days::commands as work_day_commands;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let handle = app.handle().clone();

            min_size_app(&handle);

            let pool = tauri::async_runtime::block_on(init_database(&handle))
                .map_err(std::io::Error::other)?;
            app.manage(DbState { pool });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            schedule_commands::list_schedules,
            schedule_commands::get_schedule_details,
            schedule_commands::create_schedule,
            schedule_commands::update_schedule,
            schedule_commands::delete_schedule,
            work_day_commands::create_work_day,
            work_day_commands::update_work_day_goal,
            work_day_commands::delete_work_day,
            time_entry_commands::create_time_entry,
            time_entry_commands::update_time_entry,
            time_entry_commands::delete_time_entry,
            report_commands::export_schedule_report_pdf,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

pub fn min_size_app(app_handle: &tauri::AppHandle) {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let window = app_handle
            .get_webview_window("main")
            .expect("Failed to get main webview window");

        window
            .set_min_size(Some(tauri::Size::Logical(tauri::LogicalSize {
                width: 200.0,
                height: 200.0,
            })))
            .expect("Failed to set minimum window size");
    }
}
