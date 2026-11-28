use anyhow::{anyhow, Result};
use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use chrono;
use rusqlite::params;
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct User {
    pub id: String,
    pub username: String,
    pub full_name: String,
    pub role: String,
    pub is_active: bool,
    pub created_at: String,
    pub must_change_password: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Session {
    pub id: String,
    pub user_id: String,
    pub user: User,
    pub expires_at: String,
}

/// How long a login stays valid. Sessions are deleted once they expire.
const SESSION_HOURS: i64 = 12;

/// Delete every session that has expired or been deactivated.
pub fn cleanup_sessions(conn: &Connection) -> Result<()> {
    conn.execute("DELETE FROM sessions WHERE expires_at <= datetime('now') OR is_active = 0", [])?;
    Ok(())
}

/// Delete all sessions of one user, which logs them out everywhere.
pub fn revoke_user_sessions(conn: &Connection, user_id: &str) -> Result<()> {
    conn.execute("DELETE FROM sessions WHERE user_id = ?1", params![user_id])?;
    Ok(())
}

/// Check that a session id is still valid and return the user it belongs to.
/// The role comes from the database, never from what the frontend remembers.
pub fn validate_session(conn: &Connection, session_id: &str) -> Result<User> {
    let user = conn.query_row(
        "SELECT u.id, u.username, u.full_name, u.role, u.is_active, u.created_at,
                u.must_change_password
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.id = ?1 AND s.is_active = 1
           AND s.expires_at > datetime('now') AND u.is_active = 1",
        params![session_id],
        |r| {
            Ok(User {
                id: r.get(0)?,
                username: r.get(1)?,
                full_name: r.get(2)?,
                role: r.get(3)?,
                is_active: r.get::<_, i64>(4)? != 0,
                created_at: r.get(5)?,
                must_change_password: r.get::<_, i64>(6)? != 0,
            })
        },
    );
    match user {
        Ok(u) => Ok(u),
        Err(rusqlite::Error::QueryReturnedNoRows) => {
            Err(anyhow!("Session expired, please log in again"))
        },
        Err(e) => Err(e.into()),
    }
}

pub const ANY: &[&str] = &[]; // any valid session, even readonly
pub const ADMIN: &[&str] = &["admin"];
pub const FRONT_DESK: &[&str] = &["admin", "receptionist"];
pub const LAB: &[&str] = &["admin", "technician"];
pub const STAFF: &[&str] = &["admin", "technician", "receptionist"];

/// Validate the session, check the role, and return the acting user.
pub fn authorize(conn: &Connection, session_id: &str, allowed: &[&str]) -> Result<User> {
    let user = validate_session(conn, session_id)?;
    if user.must_change_password {
        return Err(anyhow!("You must change your password before continuing."));
    }
    if !allowed.is_empty() && !allowed.contains(&user.role.as_str()) {
        return Err(anyhow!("Your role ({}) is not allowed to do this.", user.role));
    }

    Ok(user)
}

pub fn require_admin(conn: &Connection, actor_id: &str) -> Result<()> {
    let role: String = conn
        .query_row(
            "SELECT role FROM users WHERE id = ?1 AND is_active = 1",
            params![actor_id],
            |r| r.get(0),
        )
        .map_err(|_| anyhow!("unknown or disabled user"))?;

    if role != "admin" {
        return Err(anyhow!("Only an Administrator can do this"));
    }
    Ok(())
}

pub const MIN_PASSWORD_LEN: usize = 8;

/// Rules for a new password. Called from the commands, not from create_user,
/// so the debug seed (tech/tech and friends) keeps working.
pub fn validate_new_password(pw: &str) -> Result<()> {
    if pw.chars().count() < MIN_PASSWORD_LEN {
        return Err(anyhow!("Password must be at least {} characters", MIN_PASSWORD_LEN));
    }
    if pw.eq_ignore_ascii_case("admin") || pw.eq_ignore_ascii_case("password") {
        return Err(anyhow!("That password is too common"));
    }
    Ok(())
}

pub fn hash_password(password: &str) -> Result<String> {
    let salt = SaltString::generate(&mut OsRng);
    let argon2 = Argon2::default();
    let hash = argon2
        .hash_password(password.as_bytes(), &salt)
        .map_err(|e| anyhow!("Hash failed: {}", e))?;
    Ok(hash.to_string())
}

pub fn verify_password(password: &str, hash: &str) -> Result<bool> {
    let parsed = PasswordHash::new(hash).map_err(|e| anyhow!("Invalid hash: {}", e))?;
    Ok(Argon2::default().verify_password(password.as_bytes(), &parsed).is_ok())
}

pub fn seed_default_admin(conn: &Connection) -> Result<()> {
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM users", [], |r| r.get(0))?;

    if count == 0 {
        let hash = hash_password("admin")?;
        // Release builds force a new password at first login. Debug builds wipe the
        // database on every start, so forcing it there would only get in the way.
        let force = !cfg!(debug_assertions);
        conn.execute(
            "INSERT INTO users (id, username, password_hash, full_name, role, must_change_password)
             VALUES (?1, 'admin', ?2, 'Administrator', 'admin', ?3)",
            params![Uuid::new_v4().to_string(), hash, force as i64],
        )?;
    }

    Ok(())
}

pub fn login(conn: &Connection, username: &str, password: &str) -> Result<Session> {
    let result: rusqlite::Result<(String, String, String, String, i64, String, i64)> = conn.query_row(
        "SELECT id, username, password_hash, full_name, role, is_active, created_at,
                must_change_password
         FROM users WHERE username = ?1 COLLATE NOCASE",
        params![username],
        |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, String>(4)?,
                row.get::<_, i64>(5)?,
                row.get::<_, String>(6)?,
                row.get::<_, i64>(7)?,
            ))
        },
    );

    let (id, hash, full_name, role, is_active, created_at, must_change) = match result {
        Ok(r) => r,
        Err(_) => return Err(anyhow!("Invalid username or password")),
    };

    if is_active == 0 {
        return Err(anyhow!("Account is disabled"));
    }

    if !verify_password(password, &hash)? {
        return Err(anyhow!("Invalid username or password"));
    }

    let _ = cleanup_sessions(conn);

    let session_id = Uuid::new_v4().to_string();
    let modifier = format!("+{} hours", SESSION_HOURS);

    conn.execute(
        "INSERT INTO sessions (id, user_id, expires_at) VALUES (?1, ?2, datetime('now', ?3))",
        params![session_id, id, modifier],
    )?;
    let expires_at: String = conn.query_row(
        "SELECT expires_at FROM sessions WHERE id = ?1",
        params![session_id],
        |r| r.get(0),
    )?;

    // Write audit log
    let _ =
        conn.execute("INSERT INTO audit_log (user_id, action) VALUES (?1, 'login')", params![id]);

    Ok(Session {
        id: session_id,
        user_id: id.clone(),
        user: User {
            id,
            username: username.to_string(),
            full_name,
            role,
            is_active: true,
            created_at,
            must_change_password: must_change != 0,
        },
        expires_at,
    })
}

pub fn logout(conn: &Connection, session_id: &str, user_id: &str) -> Result<()> {
    conn.execute("DELETE FROM sessions WHERE id = ?1", params![session_id])?;

    let _ = conn.execute(
        "INSERT INTO audit_log (user_id, action) VALUES (?1, 'logout')",
        params![user_id],
    );

    Ok(())
}

pub fn create_user(
    conn: &Connection,
    username: &str,
    password: &str,
    full_name: &str,
    role: &str,
    actor_id: &str,
) -> Result<User> {
    require_admin(conn, actor_id)?;

    let exists: i64 = conn.query_row(
        "SELECT COUNT(*) FROM users WHERE username = ?1 COLLATE NOCASE",
        params![username],
        |r| r.get(0),
    )?;

    if exists > 0 {
        return Err(anyhow!("username already exists"));
    }

    let id = Uuid::new_v4().to_string();
    let hash = hash_password(password)?;
    let now = chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string();

    conn.execute(
        "INSERT INTO users (id, username, password_hash, full_name, role)
        VALUES (?1,?2,?3,?4,?5)",
        params![id, username, hash, full_name, role],
    )?;

    let _ = conn.execute(
        "INSERT INTO audit_log (user_id, action, entity_type, entity_id)
        Values (?1, 'user_created', 'user', ?2)",
        params![actor_id, id],
    )?;

    Ok(User {
        id,
        username: username.to_string(),
        full_name: full_name.to_string(),
        role: role.to_string(),
        is_active: true,
        created_at: now,
        must_change_password: false,
    })
}

pub fn list_users(conn: &Connection) -> Result<Vec<User>> {
    let mut stmt = conn.prepare(
        "SELECT id, username, full_name, role, is_active, created_at, must_change_password
        FROM users ORDER BY created_at ASC",
    )?;

    let users: Vec<User> = stmt
        .query_map([], |row| -> rusqlite::Result<User> {
            Ok(User {
                id: row.get(0)?,
                username: row.get(1)?,
                full_name: row.get(2)?,
                role: row.get(3)?,
                is_active: row.get::<_, i64>(4)? != 0,
                created_at: row.get(5)?,
                must_change_password: row.get::<_, i64>(6)? != 0,
            })
        })?
        .filter_map(|r| r.ok())
        .collect();
    Ok(users)
}

pub fn set_user_active(
    conn: &Connection,
    target_id: &str,
    active: bool,
    actor_id: &str,
) -> Result<()> {
    require_admin(conn, actor_id)?;

    if !active && target_id == actor_id {
        return Err(anyhow!("You can't disable your own account"));
    }

    conn.execute(
        "UPDATE users SET is_active = ?1, updated_at = datetime('now') WHERE id = ?2",
        params![active as i64, target_id],
    )?;

    if !active {
        revoke_user_sessions(conn, target_id)?;
    }

    let action = if active {
        "user_activated"
    } else {
        "user_deactivated"
    };
    let _ = conn.execute(
        "INSERT INTO audit_log (user_id, action, entity_type, entity_id)
        VALUES (?1, ?2, 'user', ?3)",
        params![actor_id, action, target_id],
    );
    Ok(())
}

pub fn reset_password(
    conn: &Connection,
    user_id: &str,
    actor_id: &str,
    new_password: &str,
) -> Result<()> {
    require_admin(conn, actor_id)?;

    let user_role: String =
        conn.query_row("SELECT role FROM users WHERE id = ?1", params![user_id], |r| r.get(0))?;

    if user_role == "admin" {
        return Err(anyhow!("cannot reset Administrator's password."));
    }

    let new_hash = hash_password(new_password)?;

    // An admin knows the temporary password, so the user must replace it at next login.
    conn.execute(
        "UPDATE users SET password_hash = ?1, must_change_password = 1,
                updated_at = datetime('now')
         WHERE id = ?2",
        params![new_hash, user_id],
    )?;
    revoke_user_sessions(conn, user_id)?;

    let _ = conn.execute(
        "INSERT INTO audit_log (user_id, action, entity_type, entity_id) VALUES (?1, 'password_changed', 'user', ?2)",
        params![actor_id, user_id],
    );

    Ok(())
}

pub fn change_password(
    conn: &Connection,
    actor_id: &str,
    user_id: &str,
    old_password: &str,
    new_password: &str,
) -> Result<()> {
    if actor_id != user_id {
        return Err(anyhow!("You can only change your own password"));
    }

    let hash: String =
        conn.query_row("SELECT password_hash FROM users WHERE id = ?1", params![user_id], |r| {
            r.get(0)
        })?;

    if !verify_password(old_password, &hash)? {
        return Err(anyhow!("current password is incorrect"));
    }

    if old_password == new_password {
        return Err(anyhow!("The new password must be different from the current one"));
    }

    let new_hash = hash_password(new_password)?;
    conn.execute(
        "UPDATE users SET password_hash = ?1, must_change_password = 0,
                updated_at = datetime('now')
         WHERE id = ?2",
        params![new_hash, user_id],
    )?;
    revoke_user_sessions(conn, user_id)?;

    let _ = conn.execute(
        "INSERT INTO audit_log (user_id, action) VALUES (?1, 'password_changed')",
        params![user_id],
    );

    Ok(())
}
