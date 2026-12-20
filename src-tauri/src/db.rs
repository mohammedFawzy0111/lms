use crate::search;
use anyhow::{Context, Result};
use rusqlite::Connection;
use std::path::Path;
use rusqlite::functions::FunctionFlags;

/// Baseline schema (version 1). FROZEN: never edit `schema.sql`.
/// Every schema change is a new numbered file under `migrations/` plus one line in `MIGRATIONS`.
const SCHEMA: &str = include_str!("schema.sql");
const BASELINE: u32 = 1;

/// Post-release changes. Append only, never edit or reorder released entries.
/// Example:
///     (3, include_str!("migrations/0003_add_name_ar.sql")),
const MIGRATIONS: &[(u32, &str)] = &[(2, include_str!("migrations/0002_perf_indexes.sql"))];

pub fn open_and_migrate(path: &Path) -> Result<Connection> {
    // Debug builds start from a clean database so schema.sql is always what runs.
    // Set LMS_KEEP_DB=1 to keep your data between restarts. Release builds never wipe.
    let wipe = cfg!(debug_assertions) && std::env::var_os("LMS_KEEP_DB").is_none();
    if wipe {
        reset_db_files(path)?;
        eprintln!("[db] debug build: wiped {:?}", path);
    }

    let conn =
        Connection::open(path).with_context(|| format!("Failed to open database at {:?}", path))?;

    conn.create_scalar_function(
        "norm_ar",
        1,
        FunctionFlags::SQLITE_UTF8 | FunctionFlags::SQLITE_DETERMINISTIC,
        |ctx| {
            let s: Option<String> = ctx.get(0)?;
            Ok(s.map(|s| crate::search::normalize(&s)))
        },
    )?;

    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;
        PRAGMA synchronous  = NORMAL;
        PRAGMA cache_size   = -32000;
        PRAGMA temp_store   = MEMORY;
        PRAGMA busy_timeout = 5000;
    ",
    )?;

    apply_migrations(&conn)?;

    search::rebuild(&conn)?;

    Ok(conn)
}

/// Delete the DB plus its WAL sidecar files so no stale data gets replayed.
fn reset_db_files(path: &Path) -> Result<()> {
    for suffix in ["", "-wal", "-shm"] {
        let mut p = path.as_os_str().to_owned();
        p.push(suffix);
        match std::fs::remove_file(&p) {
            Ok(()) => {},
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {},
            Err(e) => return Err(e.into()),
        }
    }
    Ok(())
}

fn apply_migrations(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS schema_migrations (
            version    INTEGER PRIMARY KEY,
            applied_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
    ",
    )?;

    let mut version: u32 =
        conn.query_row("SELECT COALESCE(MAX(version), 0) FROM schema_migrations", [], |row| {
            row.get(0)
        })?;

    // Fresh database: apply the baseline schema atomically with its version row.
    if version == 0 {
        let tx = conn.unchecked_transaction()?;
        tx.execute_batch(SCHEMA).context("Failed to apply schema.sql")?;
        tx.execute("INSERT INTO schema_migrations (version) VALUES (?1)", [BASELINE])?;
        tx.commit()?;
        version = BASELINE;
    }

    // Incremental migrations, each atomic with its version row.
    for &(v, sql) in MIGRATIONS.iter().filter(|m| m.0 > version) {
        let tx = conn.unchecked_transaction()?;
        tx.execute_batch(sql).with_context(|| format!("Migration {v} failed"))?;
        tx.execute("INSERT INTO schema_migrations (version) VALUES (?1)", [v])?;
        tx.commit()?;
    }

    Ok(())
}

#[allow(dead_code)]
pub fn integrity_check(conn: &Connection) -> bool {
    conn.query_row("PRAGMA integrity_check", [], |row| row.get::<_, String>(0))
        .map(|r| r == "ok")
        .unwrap_or(false)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// FNV-1a, 64 bit: tiny, dependency free and stable across Rust versions.
    fn fnv1a(text: &str) -> u64 {
        let mut h: u64 = 0xcbf29ce484222325;
        for b in text.as_bytes() {
            h ^= *b as u64;
            h = h.wrapping_mul(0x100000001b3);
        }
        h
    }

    #[test]
    fn fresh_database_reaches_latest_version() {
        let conn = Connection::open_in_memory().unwrap();
        apply_migrations(&conn).unwrap();
        let version: u32 = conn
            .query_row("SELECT MAX(version) FROM schema_migrations", [], |r| r.get(0))
            .unwrap();
        let latest = MIGRATIONS.last().map(|m| m.0).unwrap_or(BASELINE);
        assert_eq!(version, latest);
    }

    #[test]
    fn migration_numbers_are_consecutive_and_registered() {
        for (i, (v, _)) in MIGRATIONS.iter().enumerate() {
            assert_eq!(*v, BASELINE + 1 + i as u32, "MIGRATIONS must be consecutive and in order");
        }
        // Every file in migrations/ needs a line in MIGRATIONS, or it is silently skipped.
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("src/migrations");
        let files = std::fs::read_dir(dir).unwrap().count();
        assert_eq!(files, MIGRATIONS.len(), "a file in src/migrations/ is not listed in MIGRATIONS");
    }

    #[test]
    fn frozen_files_are_unchanged() {
        // To change the schema after release, add a NEW migration. Never edit these.
        let got_schema = fnv1a(SCHEMA);
        assert_eq!(got_schema, 0xc25540a531163dd8, "schema.sql changed: hash is now {got_schema:#x}");
        for (v, sql) in MIGRATIONS {
            let got = fnv1a(sql);
            let want = FROZEN_MIGRATION_HASHES.iter().find(|(n, _)| n == v).map(|m| m.1);
            assert_eq!(Some(got), want, "migration {v} changed: hash is now {got:#x}");
        }
    }

    /// (version, hash) of every released migration. Add a line for each new migration.
    const FROZEN_MIGRATION_HASHES: &[(u32, u64)] = &[(2, 0x87cafc83dcf9cf28)];
}
