use anyhow::Result;
use rusqlite::{params, Connection};

/// Arabic-aware folding for search: applied to stored text AND to the query.
pub fn normalize(s: &str) -> String {
    s.chars()
        .filter_map(|c| match c {
            // tashkeel, superscript alef, tatweel
            '\u{064B}'..='\u{065F}' | '\u{0670}' | '\u{0640}' => None,
            // alef forms -> bare alef
            'أ' | 'إ' | 'آ' | 'ٱ' => Some('ا'),
            'ى' => Some('ي'),
            'ة' => Some('ه'),
            // Arabic-Indic and Persian digits -> ASCII
            '\u{0660}'..='\u{0669}' => Some((b'0' + (c as u32 - 0x0660) as u8) as char),
            '\u{06F0}'..='\u{06F9}' => Some((b'0' + (c as u32 - 0x06F0) as u8) as char),
            _ => Some(c),
        })
        .collect()
}

fn clear(conn: &Connection, kind: &str, id: &str) -> Result<()> {
    conn.execute("DELETE FROM search_index WHERE kind = ?1 AND ref_id = ?2", params![kind, id])?;
    Ok(())
}

// The INSERT ... SELECT statements are shared by the one-row indexers below and by the
// set-based `rebuild`: `filter` is either "WHERE ... = ?1" (one row) or "" (every row).

fn patient_sql(filter: &str) -> String {
    format!(
        "INSERT INTO search_index (kind, ref_id, title, subtitle, body)
         SELECT 'patient', id, full_name,
                patient_no || COALESCE(' · ' || phone, ''),
                norm_ar(full_name || ' ' || patient_no || ' ' || COALESCE(phone, ''))
         FROM patients {filter}"
    )
}

fn request_sql(filter: &str) -> String {
    format!(
        "INSERT INTO search_index (kind, ref_id, title, subtitle, body)
         SELECT 'request', r.id, r.request_no, p.full_name,
                norm_ar(
                    r.request_no || ' ' || p.full_name || ' ' || p.patient_no || ' ' ||
                    COALESCE((SELECT group_concat(i.test_name || ' ' || i.test_code, ' ')
                              FROM lab_request_items li
                              JOIN investigations i ON i.id = li.investigation_id
                              WHERE li.request_id = r.id), '')
                )
         FROM lab_requests r JOIN patients p ON p.id = r.patient_id {filter}"
    )
}

fn invoice_sql(filter: &str) -> String {
    format!(
        "INSERT INTO search_index (kind, ref_id, title, subtitle, body)
         SELECT 'invoice', v.id, v.invoice_no, p.full_name,
                norm_ar(
                    v.invoice_no || ' ' || p.full_name || ' ' ||
                    COALESCE((SELECT group_concat(receipt_no, ' ')
                              FROM payments WHERE invoice_id = v.id), '')
                )
         FROM invoices v
         JOIN lab_requests r ON r.id = v.request_id
         JOIN patients p ON p.id = r.patient_id {filter}"
    )
}

pub fn index_patient(conn: &Connection, id: &str) -> Result<()> {
    clear(conn, "patient", id)?;
    conn.execute(&patient_sql("WHERE id = ?1"), params![id])?;
    Ok(())
}

pub fn index_request(conn: &Connection, id: &str) -> Result<()> {
    clear(conn, "request", id)?;
    conn.execute(&request_sql("WHERE r.id = ?1"), params![id])?;
    Ok(())
}

pub fn index_invoice(conn: &Connection, id: &str) -> Result<()> {
    clear(conn, "invoice", id)?;
    conn.execute(&invoice_sql("WHERE v.id = ?1"), params![id])?;
    Ok(())
}

/// Rebuild the whole index. One transaction and three set-based statements: the old
/// per-row version called `clear` (a full scan of the FTS table, because `ref_id` is
/// UNINDEXED) once per row, which made start-up quadratic in the amount of data.
pub fn rebuild(conn: &Connection) -> Result<()> {
    let tx = conn.unchecked_transaction()?;
    tx.execute("DELETE FROM search_index", [])?;
    tx.execute(&patient_sql(""), [])?;
    tx.execute(&request_sql(""), [])?;
    tx.execute(&invoice_sql(""), [])?;
    tx.commit()?;
    Ok(())
}

/// Re-index a patient and everything that carries their name (their requests and invoices).
/// one scan of FTS table however , many rows the patient has.
pub fn reindex_patient(conn: &Connection, patient_id: &str) -> Result<()> {
    remove_patient_enteries(conn, patient_id)?;
    conn.execute(&patient_sql("WHERE id = ?1"), params![patient_id])?;
    conn.execute(&request_sql("WHERE r.patient_id = ?1"), params![patient_id])?;
    conn.execute(&invoice_sql("WHERE r.patient_id = ?1"), params![patient_id])?;
    Ok(())
}

/// Delete the index row of a patient, their requests and their invoices.
/// Call this BEFORE deleting a patient: afterwards the cascade has already removed
/// the the rows these subqueries use to find the ids.
pub fn remove_patient_enteries(conn: &Connection, patient_id: &str) -> Result<()> {
    conn.execute(
        "DELETE FROM search_index
         WHERE (kind = 'patient' AND ref_id = ?1)
            OR (kind = 'request' AND ref_id IN
                  (SELECT id FROM lab_requests WHERE patient_id = ?1))
            OR (kind = 'invoice' AND ref_id IN
                  (SELECT inv.id FROM invoices inv
                   JOIN lab_requests r ON r.id = inv.request_id
                   WHERE r.patient_id = ?1))",
        params![patient_id],
    )?;
    Ok(())
}

/// Delete the index rows of a request and of its invoice. Call BEFORE deleting the request.
pub fn remove_request_entries(conn: &Connection, request_id: &str) -> Result<()> {
    conn.execute(
        "DELETE FROM search_index
         WHERE (kind = 'request' AND ref_id = ?1)
            OR (kind = 'invoice' AND ref_id IN
                  (SELECT id FROM invoices WHERE request_id = ?1))",
        params![request_id],
    )?;
    Ok(())
}

/// Turn user input into a safe FTS5 query: "inv-00 ahm" -> "\"inv-00\"* \"ahm\"*"
/// The input is normalised the same way as the indexed text.
pub fn to_match(input: &str) -> Option<String> {
    let parts: Vec<String> = normalize(input)
        .split_whitespace()
        .map(|w| format!("\"{}\"*", w.replace('"', "\"\"")))
        .collect();
    if parts.is_empty() {
        None
    } else {
        Some(parts.join(" "))
    }
}
