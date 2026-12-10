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

pub fn index_patient(conn: &Connection, id: &str) -> Result<()> {
    clear(conn, "patient", id)?;
    conn.execute(
        "INSERT INTO search_index (kind, ref_id, title, subtitle, body)
         SELECT 'patient', id, full_name,
                patient_no || COALESCE(' · ' || phone, ''),
                norm_ar(full_name || ' ' || patient_no || ' ' || COALESCE(phone, ''))
         FROM patients WHERE id = ?1",
        params![id],
    )?;
    Ok(())
}

pub fn index_request(conn: &Connection, id: &str) -> Result<()> {
    clear(conn, "request", id)?;
    conn.execute(
        "INSERT INTO search_index (kind, ref_id, title, subtitle, body)
         SELECT 'request', r.id, r.request_no, p.full_name,
                norm_ar(
                    r.request_no || ' ' || p.full_name || ' ' || p.patient_no || ' ' ||
                    COALESCE((SELECT group_concat(i.test_name || ' ' || i.test_code, ' ')
                              FROM lab_request_items li
                              JOIN investigations i ON i.id = li.investigation_id
                              WHERE li.request_id = r.id), '')
                )
         FROM lab_requests r JOIN patients p ON p.id = r.patient_id
         WHERE r.id = ?1",
        params![id],
    )?;
    Ok(())
}

pub fn index_invoice(conn: &Connection, id: &str) -> Result<()> {
    clear(conn, "invoice", id)?;
    conn.execute(
        "INSERT INTO search_index (kind, ref_id, title, subtitle, body)
         SELECT 'invoice', v.id, v.invoice_no, p.full_name,
                norm_ar(
                    v.invoice_no || ' ' || p.full_name || ' ' ||
                    COALESCE((SELECT group_concat(receipt_no, ' ')
                              FROM payments WHERE invoice_id = v.id), '')
                )
         FROM invoices v
         JOIN lab_requests r ON r.id = v.request_id
         JOIN patients p ON p.id = r.patient_id
         WHERE v.id = ?1",
        params![id],
    )?;
    Ok(())
}

pub fn rebuild(conn: &Connection) -> Result<()> {
    conn.execute("DELETE FROM search_index", [])?;
    for (kind, sql) in [
        ("patient", "SELECT id FROM patients"),
        ("request", "SELECT id FROM lab_requests"),
        ("invoice", "SELECT id FROM invoices"),
    ] {
        let ids: Vec<String> = conn
            .prepare(sql)?
            .query_map([], |r| r.get(0))?
            .collect::<std::result::Result<_, _>>()?;
        for id in ids {
            match kind {
                "patient" => index_patient(conn, &id)?,
                "request" => index_request(conn, &id)?,
                _ => index_invoice(conn, &id)?,
            }
        }
    }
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
