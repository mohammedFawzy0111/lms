use crate::backup;
use crate::billing::{self, Invoice, InvoiceDetail, NewInvoice, NewPayment, Payment};
use crate::investigations::{
    self, Category, Investigation, NewInvestigation, NewReferenceRange, ReferenceRange,
};
use crate::patients::{self, DuplicateWarning, NewPatient, Patient};
use crate::profiles::{self, NewProfile, Profile, ProfileWithTests};
use crate::requests::{self, LabRequest, NewPatientWithRequest, NewRequest, RequestDetail};
use crate::results::{self, RequestResultsView, SaveResult};
use crate::{auth, AppState};
use rusqlite::params;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tauri::Manager;
use tauri::State;

#[derive(Debug, Serialize)]
pub struct AppInfo {
    pub version: String,
    pub os: String,
    pub data_dir: String,
    pub db_path: String,
    pub log_dir: String,
}

#[derive(Serialize)]
pub struct ApiResult<T: Serialize> {
    pub ok: bool,
    pub data: Option<T>,
    pub error: Option<String>,
}

impl<T: Serialize> ApiResult<T> {
    pub fn ok(data: T) -> Self {
        Self { ok: true, data: Some(data), error: None }
    }
    pub fn err(msg: impl Into<String>) -> Self {
        Self {
            ok: false,
            data: None,
            error: Some(msg.into()),
        }
    }
}

#[derive(Debug, Serialize)]
pub struct BackupFileInfo {
    pub filename: String,
    pub path: String,
    pub size: u64,
}

#[derive(Debug, Serialize)]
pub struct PrintData {
    pub results: RequestResultsView,
    pub settings: LabSettings,
}

#[derive(Debug, Serialize)]
pub struct ReportLogEntry {
    pub id: String,
    pub generated_by: Option<String>,
    pub generated_by_name: Option<String>,
    pub generated_at: String,
}

#[derive(Debug, Serialize)]
pub struct DashboardStats {
    pub today_patients: i64,
    pub today_revenue: Option<f64>,
    pub pending_investigation: i64,
    pub completed_today: i64,
    pub monthly_patients: i64,
    pub monthly_revenue: Option<f64>,
}

#[derive(Debug, Serialize)]
pub struct RecentActivityEntry {
    pub action: String,
    pub entity_type: Option<String>,
    pub username: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Serialize)]
pub struct PendingResultEntry {
    pub request_id: String,
    pub request_no: String,
    pub patient_name: String,
    pub test_name: String,
    pub priority: String,
}

#[derive(Debug, Serialize)]
pub struct SearchResult {
    pub kind: String, // "patient" | "investigation" | "request" | "invoice"
    pub id: String,
    pub title: String,
    pub subtitle: String,
    pub extra: Option<String>,
}

// === Auth ===
macro_rules! authorize {
    ($conn:expr, $session_id:expr, $roles:expr) => {
        match auth::authorize(&$conn, &$session_id, &$roles) {
            Ok(user) => user,
            Err(e) => return ApiResult::err(e.to_string()),
        }
    };
}

#[tauri::command]
pub fn cmd_login(
    state: State<AppState>,
    username: String,
    password: String,
) -> ApiResult<auth::Session> {
    let conn = state.db.lock().unwrap();
    match auth::login(&conn, &username, &password) {
        Ok(session) => ApiResult::ok(session),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_logout(state: State<AppState>, session_id: String, user_id: String) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    match auth::logout(&conn, &session_id, &user_id) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_validate_session(state: State<AppState>, session_id: String) -> ApiResult<auth::User> {
    let conn = state.db.lock().unwrap();
    match auth::validate_session(&conn, &session_id) {
        Ok(user) => ApiResult::ok(user),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

// ── Settings ──────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Deserialize)]
pub struct LabSettings {
    pub lab_name: String,
    pub lab_address: String,
    pub lab_phone: String,
    pub lab_email: String,
    pub theme: String,
    pub currency: String,
    pub date_format: String,
    pub language: String,
}

#[tauri::command]
pub fn cmd_get_settings(state: State<AppState>) -> ApiResult<LabSettings> {
    let conn = state.db.lock().unwrap();

    let get = |key: &str| -> String {
        conn.query_row("SELECT value FROM lab_settings WHERE key = ?1", [key], |r| {
            r.get::<_, Option<String>>(0)
        })
        .ok()
        .flatten()
        .unwrap_or_default()
    };

    ApiResult::ok(LabSettings {
        lab_name: get("lab_name"),
        lab_address: get("lab_address"),
        lab_phone: get("lab_phone"),
        lab_email: get("lab_email"),
        theme: get("theme"),
        currency: get("currency"),
        date_format: get("date_format"),
        language: get("language"),
    })
}

#[tauri::command]
pub fn cmd_set_setting(
    state: State<AppState>,
    key: String,
    value: String,
    session_id: String,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ADMIN);
    match conn.execute(
        "INSERT INTO lab_settings (key, value, updated_at)
         VALUES (?1, ?2, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = ?2, updated_at = datetime('now')",
        params![key, value],
    ) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_backup_now(
    app: tauri::AppHandle,
    state: State<AppState>,
    dest_dir: String,
    session_id: String,
) -> ApiResult<String> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ADMIN);
    let filename = backup::generate_backup_filename();
    let dest_path = PathBuf::from(&dest_dir).join(&filename);

    match std::fs::create_dir_all(&dest_dir) {
        Ok(_) => {},
        Err(e) => return ApiResult::err(format!("Cannot create backup directory: {}", e)),
    }

    match backup::backup_to_file(&conn, &dest_path) {
        Ok(_) => {
            // update last backup timestamp in settings
            let _ = conn.execute(
                "INSERT INTO lab_settings (key, value, updated_at)
                VALUES ('last_backup_at', datetime('now'), datetime('now'))
                ON CONFLICT (key) DO UPDATE SET value = datetime('now'), updated_at = datetime('now')",
                []
            );

            let _ = app; // reserved for future notification use
            ApiResult::ok(dest_path.to_string_lossy().to_string())
        },
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_list_backups(
    state: State<AppState>,
    dir: String,
    session_id: String,
) -> ApiResult<Vec<BackupFileInfo>> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ADMIN);
    let path = PathBuf::from(&dir);
    match backup::list_backups(&path) {
        Ok(list) => {
            let infos: Vec<BackupFileInfo> = list
                .into_iter()
                .map(|(filename, path, size)| BackupFileInfo { filename, path, size })
                .collect();
            ApiResult::ok(infos)
        },
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_verify_backup(
    state: State<AppState>,
    path: String,
    session_id: String,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ADMIN);
    match backup::verify_backup(&PathBuf::from(path)) {
        Ok(valid) => ApiResult::ok(valid),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_restore_backup(
    app: tauri::AppHandle,
    state: State<AppState>,
    session_id: String,
    backup_path: String,
) -> ApiResult<bool> {
    {
        // Check the caller, then release the lock before touching the database file.
        let conn = state.db.lock().unwrap();
        let _ = authorize!(conn, session_id, auth::ADMIN);
    }
    let data_dir = match app.path().app_data_dir() {
        Ok(d) => d,
        Err(e) => return ApiResult::err(e.to_string()),
    };

    let live_db_path = data_dir.join("lms.db");
    let safety_copy_path =
        data_dir.join(format!("lms-pre-restor-{}", chrono::Local::now().format("%Y%m%d-%H%M%S")));

    match backup::restore_from_file(&PathBuf::from(backup_path), &live_db_path, &safety_copy_path) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_create_user(
    state: State<AppState>,
    session_id: String,
    username: String,
    password: String,
    full_name: String,
    role: String,
) -> ApiResult<auth::User> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::ADMIN);
    match auth::create_user(&conn, &username, &password, &full_name, &role, &actor.id) {
        Ok(user) => ApiResult::ok(user),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_list_users(state: State<AppState>, session_id: String) -> ApiResult<Vec<auth::User>> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ADMIN);
    match auth::list_users(&conn) {
        Ok(users) => ApiResult::ok(users),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_set_user_active(
    state: State<AppState>,
    session_id: String,
    target_id: String,
    active: bool,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::ADMIN);
    match auth::set_user_active(&conn, &target_id, active, &actor.id) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_change_password(
    state: State<AppState>,
    session_id: String,
    user_id: String,
    old_password: String,
    new_password: String,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let actor = match auth::validate_session(&conn, &session_id) {
        Ok(u) => u,
        Err(e) => return ApiResult::err(e.to_string()),
    };
    if let Err(e) = auth::validate_new_password(&new_password) {
        return ApiResult::err(e.to_string());
    }

    match auth::change_password(&conn, &actor.id, &user_id, &old_password, &new_password) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_reset_password(
    state: State<AppState>,
    user_id: String,
    session_id: String,
    new_password: String,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::ADMIN);
    match auth::reset_password(&conn, &user_id, &actor.id, &new_password) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_create_patient(
    state: State<AppState>,
    patient: NewPatient,
    session_id: String,
) -> ApiResult<Patient> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::FRONT_DESK);
    match patients::create_patient(&conn, patient, &actor.id) {
        Ok(p) => ApiResult::ok(p),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_update_patient(
    state: State<AppState>,
    session_id: String,
    id: String,
    patient: NewPatient,
) -> ApiResult<Patient> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::FRONT_DESK);
    match patients::update_patient(&conn, &id, patient, &actor.id) {
        Ok(p) => ApiResult::ok(p),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_delete_patient(
    state: State<AppState>,
    session_id: String,
    id: String,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::ADMIN);
    match patients::delete_patient(&conn, &id, &actor.id) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_get_patient(
    state: State<AppState>,
    id: String,
    session_id: String,
) -> ApiResult<Patient> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);
    match patients::get_patient(&conn, &id) {
        Ok(p) => ApiResult::ok(p),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_list_patients(
    state: State<AppState>,
    limit: Option<i64>,
    offset: Option<i64>,
    session_id: String,
) -> ApiResult<Vec<Patient>> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);
    match patients::list_patients(&conn, limit.unwrap_or(50), offset.unwrap_or(0)) {
        Ok(list) => ApiResult::ok(list),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_search_patients(
    state: State<AppState>,
    query: String,
    limit: Option<i64>,
    session_id: String,
) -> ApiResult<Vec<Patient>> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);
    match patients::search_patients(&conn, &query, limit.unwrap_or(50)) {
        Ok(list) => ApiResult::ok(list),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_check_patient_duplicates(
    state: State<AppState>,
    full_name: String,
    phone: Option<String>,
    dob: Option<String>,
    session_id: String,
) -> ApiResult<Vec<DuplicateWarning>> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);
    match patients::check_dublicates(&conn, &full_name, phone.as_deref(), dob.as_deref()) {
        Ok(list) => ApiResult::ok(list),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_list_categories(state: State<AppState>, session_id: String) -> ApiResult<Vec<Category>> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);
    match investigations::list_categories(&conn) {
        Ok(list) => ApiResult::ok(list),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_create_category(
    state: State<AppState>,
    name: String,
    session_id: String,
) -> ApiResult<Category> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ADMIN);
    match investigations::create_category(&conn, &name) {
        Ok(c) => ApiResult::ok(c),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_create_investigation(
    state: State<AppState>,
    session_id: String,
    inv: NewInvestigation,
) -> ApiResult<Investigation> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::ADMIN);
    match investigations::create_investigation(&conn, inv, &actor.id) {
        Ok(i) => ApiResult::ok(i),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_update_investigation(
    state: State<AppState>,
    session_id: String,
    id: String,
    inv: NewInvestigation,
) -> ApiResult<Investigation> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::ADMIN);
    match investigations::update_investigation(&conn, &id, inv, &actor.id) {
        Ok(i) => ApiResult::ok(i),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_set_investigation_active(
    state: State<AppState>,
    session_id: String,
    id: String,
    active: bool,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::ADMIN);
    match investigations::set_investigation_active(&conn, &id, active, &actor.id) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_delete_investigation(
    state: State<AppState>,
    session_id: String,
    id: String,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::ADMIN);
    match investigations::delete_investigation(&conn, &id, &actor.id) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_list_investigations(
    state: State<AppState>,
    category_id: Option<String>,
    search: Option<String>,
    include_inactive: Option<bool>,
    session_id: String,
) -> ApiResult<Vec<Investigation>> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);
    match investigations::list_investigations(
        &conn,
        category_id.as_deref(),
        search.as_deref(),
        include_inactive.unwrap_or(false),
    ) {
        Ok(list) => ApiResult::ok(list),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_list_reference_ranges(
    state: State<AppState>,
    investigation_id: String,
    session_id: String,
) -> ApiResult<Vec<ReferenceRange>> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);
    match investigations::list_reference_ranges(&conn, &investigation_id) {
        Ok(list) => ApiResult::ok(list),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_add_reference_range(
    state: State<AppState>,
    investigation_id: String,
    range: NewReferenceRange,
    session_id: String,
) -> ApiResult<ReferenceRange> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ADMIN);
    match investigations::add_reference_range(&conn, &investigation_id, range) {
        Ok(r) => ApiResult::ok(r),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_delete_reference_range(
    state: State<AppState>,
    id: String,
    session_id: String,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ADMIN);
    match investigations::delete_reference_range(&conn, &id) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_list_profiles(state: State<AppState>, session_id: String) -> ApiResult<Vec<Profile>> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);
    match profiles::list_profiles(&conn) {
        Ok(list) => ApiResult::ok(list),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_get_profile(
    state: State<AppState>,
    id: String,
    session_id: String,
) -> ApiResult<ProfileWithTests> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);
    match profiles::get_profile(&conn, &id) {
        Ok(p) => ApiResult::ok(p),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_create_profile(
    state: State<AppState>,
    session_id: String,
    profile: NewProfile,
) -> ApiResult<ProfileWithTests> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::ADMIN);
    match profiles::create_profile(&conn, profile, &actor.id) {
        Ok(p) => ApiResult::ok(p),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_update_profile(
    state: State<AppState>,
    session_id: String,
    id: String,
    profile: NewProfile,
) -> ApiResult<ProfileWithTests> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::ADMIN);
    match profiles::update_profile(&conn, &id, profile, &actor.id) {
        Ok(p) => ApiResult::ok(p),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_set_profile_active(
    state: State<AppState>,
    session_id: String,
    id: String,
    active: bool,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::ADMIN);
    match profiles::set_profile_active(&conn, &id, active, &actor.id) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_delete_profile(
    state: State<AppState>,
    session_id: String,
    id: String,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::ADMIN);
    match profiles::delete_profile(&conn, &id, &actor.id) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_create_request(
    state: State<AppState>,
    session_id: String,
    request: NewRequest,
) -> ApiResult<RequestDetail> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::FRONT_DESK);
    match requests::create_request(&conn, request, &actor.id) {
        Ok(r) => ApiResult::ok(r),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_create_patient_with_request(
    state: State<AppState>,
    session_id: String,
    payload: NewPatientWithRequest,
) -> ApiResult<RequestDetail> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::FRONT_DESK);
    match requests::create_patient_with_request(&conn, payload, &actor.id) {
        Ok(r) => ApiResult::ok(r),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_get_request(
    state: State<AppState>,
    id: String,
    session_id: String,
) -> ApiResult<RequestDetail> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);
    match requests::get_request(&conn, &id) {
        Ok(r) => ApiResult::ok(r),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_list_requests(
    state: State<AppState>,
    status: Option<String>,
    search: Option<String>,
    limit: Option<i64>,
    session_id: String,
) -> ApiResult<Vec<LabRequest>> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);
    match requests::list_requests(&conn, status.as_deref(), search.as_deref(), limit.unwrap_or(100))
    {
        Ok(list) => ApiResult::ok(list),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_update_request_status(
    state: State<AppState>,
    session_id: String,
    id: String,
    status: String,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::STAFF);
    match requests::update_request_status(&conn, &id, &status, &actor.id) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_update_item_status(
    state: State<AppState>,
    session_id: String,
    item_id: String,
    status: String,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::STAFF);
    match requests::update_item_status(&conn, &item_id, &status, &actor.id) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_delete_request(
    state: State<AppState>,
    session_id: String,
    id: String,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::ADMIN);
    match requests::delete_request(&conn, &id, &actor.id) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_get_request_results(
    state: State<AppState>,
    request_id: String,
    session_id: String,
) -> ApiResult<RequestResultsView> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);
    match results::get_request_results(&conn, &request_id) {
        Ok(r) => ApiResult::ok(r),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_save_result(
    state: State<AppState>,
    session_id: String,
    entry: SaveResult,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::LAB);
    match results::save_result(&conn, entry, &actor.id) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_finalize_results(
    state: State<AppState>,
    session_id: String,
    request_id: String,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::LAB);
    match results::finalize_all_results(&conn, &request_id, &actor.id) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_log_report(
    state: State<AppState>,
    session_id: String,
    request_id: String,
) -> ApiResult<bool> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::STAFF);
    match conn.execute("INSERT INTO report_log (id, request_id, generated_by) VALUES (lower(hex(randomblob(16))), ?1, ?2)", params![request_id, actor.id]) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_get_print_data(
    state: State<AppState>,
    request_id: String,
    session_id: String,
) -> ApiResult<PrintData> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);

    let results = match results::get_request_results(&conn, &request_id) {
        Ok(r) => r,
        Err(e) => return ApiResult::err(e.to_string()),
    };

    let get = |key: &str| -> String {
        conn.query_row("SELECT value FROM lab_settings WHERE key=?1", [key], |r| {
            r.get::<_, Option<String>>(0)
        })
        .ok()
        .flatten()
        .unwrap_or_default()
    };

    let settings = LabSettings {
        lab_name: get("lab_name"),
        lab_address: get("lab_address"),
        lab_phone: get("lab_phone"),
        lab_email: get("lab_email"),
        theme: get("theme"),
        currency: get("currency"),
        date_format: get("date_format"),
        language: get("language"),
    };

    ApiResult::ok(PrintData { results, settings })
}

#[tauri::command]
pub fn cmd_list_report_log(
    state: State<AppState>,
    request_id: String,
    session_id: String,
) -> ApiResult<Vec<ReportLogEntry>> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);
    let mut stmt = match conn.prepare(
        "SELECT rl.id, rl.generated_by, u.full_name, rl.generated_at FROM report_log rl
        LEFT JOIN users u ON u.id = rl.generated_by
        WHERE rl.request_id = ?1 ORDER BY rl.generated_at DESC",
    ) {
        Ok(s) => s,
        Err(e) => return ApiResult::err(e.to_string()),
    };

    let enteries: Vec<ReportLogEntry> = stmt
        .query_map(params![request_id], |row| {
            Ok(ReportLogEntry {
                id: row.get(0)?,
                generated_by: row.get(1)?,
                generated_by_name: row.get(2)?,
                generated_at: row.get(3)?,
            })
        })
        .map(|rows| rows.filter_map(|r| r.ok()).collect())
        .unwrap_or_default();

    ApiResult::ok(enteries)
}

#[tauri::command]
pub fn cmd_create_invoice(
    state: State<AppState>,
    session_id: String,
    invoice: NewInvoice,
) -> ApiResult<InvoiceDetail> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::FRONT_DESK);
    match billing::create_invoice(&conn, invoice, &actor.id) {
        Ok(i) => ApiResult::ok(i),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_update_invoice_adjustments(
    state: State<AppState>,
    session_id: String,
    invoice_id: String,
    discount_type: String,
    discount_value: f64,
    tax_percent: f64,
    additional_fees: f64,
) -> ApiResult<InvoiceDetail> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::FRONT_DESK);
    match billing::update_invoice_adjustments(
        &conn,
        &invoice_id,
        &discount_type,
        discount_value,
        tax_percent,
        additional_fees,
        &actor.id,
    ) {
        Ok(i) => ApiResult::ok(i),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_get_invoice(
    state: State<AppState>,
    id: String,
    session_id: String,
) -> ApiResult<InvoiceDetail> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::FRONT_DESK);
    match billing::get_invoice(&conn, &id) {
        Ok(i) => ApiResult::ok(i),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_get_invoice_by_request(
    state: State<AppState>,
    request_id: String,
    session_id: String,
) -> ApiResult<Option<String>> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::FRONT_DESK);
    match billing::get_invoice_by_request(&conn, &request_id) {
        Ok(id) => ApiResult::ok(id),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_list_invoices(
    state: State<AppState>,
    status: Option<String>,
    search: Option<String>,
    limit: Option<i64>,
    session_id: String,
) -> ApiResult<Vec<Invoice>> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::FRONT_DESK);
    match billing::list_invoices(&conn, status.as_deref(), search.as_deref(), limit.unwrap_or(100))
    {
        Ok(list) => ApiResult::ok(list),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_record_payment(
    state: State<AppState>,
    session_id: String,
    payment: NewPayment,
) -> ApiResult<Payment> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::FRONT_DESK);
    match billing::record_payment(&conn, payment, &actor.id) {
        Ok(p) => ApiResult::ok(p),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_get_payment(
    state: State<AppState>,
    id: String,
    session_id: String,
) -> ApiResult<Payment> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::FRONT_DESK);
    match billing::get_payment(&conn, &id) {
        Ok(p) => ApiResult::ok(p),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_get_dashboard_stats(
    state: State<AppState>,
    session_id: String,
) -> ApiResult<DashboardStats> {
    let conn = state.db.lock().unwrap();
    let actor = authorize!(conn, session_id, auth::ANY);

    // Money is only for roles that may read billing; everyone else gets None (null).
    let sees_money = auth::FRONT_DESK.contains(&actor.role.as_str());

    // Single query with 6 scalar subqueries — one round-trip instead of 6.
    // Timestamps are stored in UTC. Each "today" / "this month" test is a range on the bare
    // column (never date(col) = ...), so the created_at / paid_at / updated_at indexes work.
    // The bounds are the local day / month converted back to UTC.
    match conn.query_row(
        "WITH b AS (SELECT
            datetime(date('now','localtime'), 'utc')                                 AS day_start,
            datetime(date('now','localtime'), '+1 day', 'utc')                       AS day_end,
            datetime(date('now','localtime','start of month'), 'utc')                AS month_start,
            datetime(date('now','localtime','start of month','+1 month'), 'utc')     AS month_end)
        SELECT
            (SELECT COUNT(*) FROM patients, b WHERE created_at >= day_start AND created_at < day_end) AS today_patients,
            (SELECT COALESCE(SUM(amount), 0) FROM payments, b WHERE paid_at >= day_start AND paid_at < day_end) AS today_revenue,
            (SELECT COUNT(*) FROM lab_request_items WHERE status NOT IN ('completed', 'delivered', 'cancelled')) AS pending_investigation,
            (SELECT COUNT(*) FROM results, b WHERE is_draft = 0 AND updated_at >= day_start AND updated_at < day_end) AS completed_today,
            (SELECT COUNT(*) FROM patients, b WHERE created_at >= month_start AND created_at < month_end) AS monthly_patients,
            (SELECT COALESCE(SUM(amount), 0) FROM payments, b WHERE paid_at >= month_start AND paid_at < month_end) AS monthly_revenue
        ",
        [],
        |r| {
            Ok(DashboardStats {
                today_patients: r.get(0)?,
                today_revenue: sees_money.then(|| r.get(1)).transpose()?,
                pending_investigation: r.get(2)?,
                completed_today: r.get(3)?,
                monthly_patients: r.get(4)?,
                monthly_revenue: sees_money.then(|| r.get(5)).transpose()?,
            })
        },
    ) {
        Ok(r) => ApiResult::ok(r),
        Err(e) => ApiResult::err(e.to_string()),
    }
}

#[tauri::command]
pub fn cmd_get_recent_activity(
    state: State<AppState>,
    limit: Option<i64>,
    session_id: String,
) -> ApiResult<Vec<RecentActivityEntry>> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);
    let mut stmt = match conn.prepare(
        "SELECT a.action, a.entity_type, u.full_name, a.created_at
        FROM audit_log a LEFT JOIN users u ON u.id = a.user_id
        ORDER BY a.created_at DESC LIMIT ?1",
    ) {
        Ok(s) => s,
        Err(e) => return ApiResult::err(e.to_string()),
    };

    let enteries: Vec<RecentActivityEntry> = stmt
        .query_map(params![limit.unwrap_or(15)], |row| {
            Ok(RecentActivityEntry {
                action: row.get(0)?,
                entity_type: row.get(1)?,
                username: row.get(2)?,
                created_at: row.get(3)?,
            })
        })
        .map(|rows| rows.filter_map(|r| r.ok()).collect())
        .unwrap_or_default();

    ApiResult::ok(enteries)
}

#[tauri::command]
pub fn cmd_get_pending_results(
    state: State<AppState>,
    limit: Option<i64>,
    session_id: String,
) -> ApiResult<Vec<PendingResultEntry>> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);
    let mut stmt = match conn.prepare(
        "SELECT r.id, r.request_no, p.full_name, i.test_name, r.priority
        FROM lab_request_items ri 
        JOIN lab_requests r ON r.id = ri.request_id
        JOIN patients p ON p.id = r.patient_id
        JOIN investigations i ON i.id = ri.investigation_id
        WHERE ri.status NOT IN ('completed', 'delivered', 'cancelled')
        ORDER BY CASE r.priority WHEN 'urgent' THEN 0 ELSE 1 END, r.request_date ASC 
        LIMIT ?1",
    ) {
        Ok(s) => s,
        Err(e) => return ApiResult::err(e.to_string()),
    };

    let enteries: Vec<PendingResultEntry> = stmt
        .query_map(params![limit.unwrap_or(10)], |row| {
            Ok(PendingResultEntry {
                request_id: row.get(0)?,
                request_no: row.get(1)?,
                patient_name: row.get(2)?,
                test_name: row.get(3)?,
                priority: row.get(4)?,
            })
        })
        .map(|rows| rows.filter_map(|r| r.ok()).collect())
        .unwrap_or_default();

    ApiResult::ok(enteries)
}

#[tauri::command]
pub fn cmd_global_search(
    state: State<AppState>,
    query: String,
    session_id: String,
) -> ApiResult<Vec<SearchResult>> {
    let conn = state.db.lock().unwrap();

    let actor = authorize!(conn, session_id, auth::ANY);
    let sees_billing = auth::FRONT_DESK.contains(&actor.role.as_str());

    let Some(m) = crate::search::to_match(&query) else {
        return ApiResult::ok(vec![]);
    };

    let mut stmt = match conn.prepare(
        "SELECT kind, ref_id, title, subtitle FROM search_index
     WHERE search_index MATCH ?1 ORDER BY rank LIMIT 8",
    ) {
        Ok(s) => s,
        Err(e) => return ApiResult::err(e.to_string()),
    };

    let rows = match stmt.query_map(params![m], |row| {
        Ok(SearchResult {
            kind: row.get(0)?,
            id: row.get(1)?,
            title: row.get(2)?,
            subtitle: row.get(3)?,
            extra: None,
        })
    }) {
        Ok(r) => r,
        Err(e) => return ApiResult::err(e.to_string()),
    };

    let results: Vec<SearchResult> = match rows.collect::<Result<Vec<_>, _>>() {
        Ok(v) => v,
        Err(e) => return ApiResult::err(e.to_string()),
    };

    let results: Vec<SearchResult> = results
        .into_iter()
        .filter(|r| sees_billing || !matches!(r.kind.as_str(), "invoice" | "receipt"))
        .collect();

    ApiResult::ok(results)
}

#[tauri::command]
pub fn cmd_get_app_info(
    app: tauri::AppHandle,
    state: State<AppState>,
    session_id: String,
) -> ApiResult<AppInfo> {
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ANY);
    let data_dir = match app.path().app_data_dir() {
        Ok(d) => d,
        Err(e) => return ApiResult::err(e.to_string()),
    };
    let log_dir = match app.path().app_log_dir() {
        Ok(d) => d,
        Err(e) => return ApiResult::err(e.to_string()),
    };
    ApiResult::ok(AppInfo {
        version: env!("CARGO_PKG_VERSION").to_string(),
        os: format!("{} {}", std::env::consts::OS, std::env::consts::ARCH),
        db_path: data_dir.join("lms.db").to_string_lossy().into_owned(),
        data_dir: data_dir.to_string_lossy().into_owned(),
        log_dir: log_dir.to_string_lossy().into_owned(),
    })
}

#[tauri::command]
pub fn cmd_open_log_folder(
    app: tauri::AppHandle,
    state: State<AppState>,
    session_id: String,
) -> ApiResult<bool> {
    use tauri_plugin_opener::OpenerExt;
    let conn = state.db.lock().unwrap();
    let _ = authorize!(conn, session_id, auth::ADMIN);
    let dir = match app.path().app_log_dir() {
        Ok(d) => d,
        Err(e) => return ApiResult::err(e.to_string()),
    };
    let _ = std::fs::create_dir_all(&dir);
    match app.opener().open_path(dir.to_string_lossy().to_string(), None::<&str>) {
        Ok(_) => ApiResult::ok(true),
        Err(e) => ApiResult::err(e.to_string()),
    }
}
