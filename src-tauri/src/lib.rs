mod auth;
mod backup;
mod billing;
mod commands;
mod db;
mod investigations;
mod patients;
mod profiles;
mod requests;
mod results;
mod search;
mod seed;

#[cfg(debug_assertions)]
mod devseed;

use rusqlite::Connection;
use std::sync::{Arc, Mutex};
use tauri::Manager;
use tracing_appender::rolling::{RollingFileAppender, Rotation};

pub struct AppState {
    pub db: Arc<Mutex<Connection>>,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // ---- logging: app log dir (never a compile-time path) ----
            let log_dir = app.path().app_log_dir().expect("could not resolve log directory");
            let _ = std::fs::create_dir_all(&log_dir);

            let default_level = if cfg!(debug_assertions) { "debug" } else { "info" };
            let filter = tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new(default_level));

            match RollingFileAppender::builder()
                .rotation(Rotation::DAILY)
                .filename_prefix("lms")
                .filename_suffix("log")
                .max_log_files(7)
                .build(&log_dir) {
                    Ok(writer) => {
                        let _ = tracing_subscriber::fmt()
                            .with_writer(writer)
                            .with_ansi(false)
                            .with_env_filter(filter)
                            .try_init();
                    }

                    Err(e) => {
                        // never abort because logging failed; fall back to stderr
                        let _ = tracing_subscriber::fmt().with_env_filter(filter).try_init();
                        eprintln!("could not create log files in {:?}: {}", log_dir, e);
                    }
                }

            // Panics (release builds abort) must reach the log before the process dies.
            let prev_hook = std::panic::take_hook();
            std::panic::set_hook(Box::new(move |info| {
                let bt = std::backtrace::Backtrace::force_capture();
                tracing::error!("PANIC: {info}\n{bt}");
                prev_hook(info);
            }));

            tracing::info!(
                "=== LMS {} starting, logging to {:?} ===",
                env!("CARGO_PKG_VERSION"),
                log_dir
            );

            let data_dir = app.path().app_data_dir().expect("could not resolve app data directory");

            std::fs::create_dir_all(&data_dir)?;
            let db_path = data_dir.join("lms.db");

            let conn = db::open_and_migrate(&db_path).expect("failed to initialize the database");

            auth::seed_default_admin(&conn).expect("Faild to seed admin data");
            let _ = auth::cleanup_sessions(&conn);

            let resource_path = if cfg!(debug_assertions) {
                std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("seed/investigations.csv")
            } else {
                app.path()
                    .resolve("seed/investigations.csv", tauri::path::BaseDirectory::Resource)
                    .unwrap_or_else(|_| std::path::PathBuf::from("seed/investigations.csv"))
            };
            tracing::info!("Resolved seed CSV path: {:?}", resource_path);
            if let Err(e) = seed::import_if_empty(&conn, &resource_path) {
                tracing::warn!("Investiagation seed import failed: {}", e);
            }

            #[cfg(debug_assertions)]
            {
                if let Err(e) = devseed::seed_if_empty(&conn) {
                    tracing::warn!("Dev seed failed: {}", e);
                }
            }

            // --------Auto backup check -----
            let backup_auto: String = conn.query_row(
                "SELECT value FROM lab_settings WHERE key = 'backup_auto'",
                [],
                |r| r.get::<_, Option<String>>(0)
            ).ok().flatten().unwrap_or_default();

            if backup_auto == "1" { 
                let backup_dir: String = conn.query_row(
                    "SELECT value FROM lab_settings WHERE key = 'backup_dir'",
                    [],
                    |r| r.get::<_, Option<String>>(0)
                ).ok().flatten().unwrap_or_default();

                let interval_hours: i64= conn.query_row(
                    "SELECT value FROM lab_settings WHERE key = 'backup_interval'",
                    [],
                    |r| r.get::<_, Option<String>>(0)
                ).ok().flatten().and_then(|v| v.parse().ok()).unwrap_or(24);

                let last_backup: Option<String> = conn.query_row(
                    "SELECT value FROM lab_settings WHERE key = 'last_backup_at'",
                    [],
                    |r| r.get::<_, Option<String>>(0)
                ).ok().flatten();

                let due = match last_backup {
                    None => true,
                    Some(ts) => {
                        if let Ok(last) = chrono::NaiveDateTime::parse_from_str(&ts, "%Y-%m-%d %H:%M:%S"){
                            let elapsed = chrono::Utc::now().naive_utc().signed_duration_since(last);
                            elapsed.num_hours() >= interval_hours
                        } else {
                            true
                        }
                    }
                };

                if due && !backup_dir.is_empty() {
                    let filename = backup::generate_backup_filename();
                    let dest_path = std::path::PathBuf::from(&backup_dir).join(&filename);
                    if std::fs::create_dir_all(&backup_dir).is_ok() {
                        match backup::backup_to_file(&conn, &dest_path){
                            Ok(_) => {
                                tracing::info!("Automatic backup completed: {:?}", dest_path);
                                let _ = conn.execute(
                                    "INSERT INTO lab_settings (key, value, updated_at)
                                    VALUES ('last_backup_at', datetime('now'), datetime('now'))
                                    ON CONFLICT(key) DO UPDATE SET value = datetime('now'), updated_at = datetime('now')",
                                    [],
                                );
                            }
                            Err(e) => tracing::warn!("Auto backup failed: {}", e),
                        }
                    }
                }
            }

            app.manage(AppState { db: Arc::new(Mutex::new(conn)) });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::cmd_login,
            commands::cmd_logout,
            commands::cmd_validate_session,
            commands::cmd_get_settings,
            commands::cmd_set_setting,
            commands::cmd_create_user,
            commands::cmd_list_users,
            commands::cmd_set_user_active,
            commands::cmd_change_password,
            commands::cmd_reset_password,
            commands::cmd_create_patient,
            commands::cmd_update_patient,
            commands::cmd_delete_patient,
            commands::cmd_get_patient,
            commands::cmd_search_patients,
            commands::cmd_list_patients,
            commands::cmd_check_patient_duplicates,
            commands::cmd_list_categories,
            commands::cmd_create_category,
            commands::cmd_create_investigation,
            commands::cmd_update_investigation,
            commands::cmd_set_investigation_active,
            commands::cmd_delete_investigation,
            commands::cmd_list_investigations,
            commands::cmd_list_reference_ranges,
            commands::cmd_add_reference_range,
            commands::cmd_delete_reference_range,
            commands::cmd_list_profiles,
            commands::cmd_get_profile,
            commands::cmd_create_profile,
            commands::cmd_update_profile,
            commands::cmd_set_profile_active,
            commands::cmd_delete_profile,
            commands::cmd_create_request,
            commands::cmd_create_patient_with_request,
            commands::cmd_get_request,
            commands::cmd_list_requests,
            commands::cmd_update_request_status,
            commands::cmd_update_item_status,
            commands::cmd_delete_request,
            commands::cmd_get_request_results,
            commands::cmd_save_result,
            commands::cmd_finalize_results,
            commands::cmd_log_report,
            commands::cmd_get_print_data,
            commands::cmd_list_report_log,
            commands::cmd_create_invoice,
            commands::cmd_update_invoice_adjustments,
            commands::cmd_get_invoice,
            commands::cmd_get_invoice_by_request,
            commands::cmd_list_invoices,
            commands::cmd_record_payment,
            commands::cmd_get_payment,
            commands::cmd_get_dashboard_stats,
            commands::cmd_get_recent_activity,
            commands::cmd_get_pending_results,
            commands::cmd_global_search,
            commands::cmd_backup_now,
            commands::cmd_list_backups,
            commands::cmd_verify_backup,
            commands::cmd_restore_backup,
            commands::cmd_get_app_info,
            commands::cmd_open_log_folder,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
