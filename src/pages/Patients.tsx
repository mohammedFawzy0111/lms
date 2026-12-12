import { useEffect, useRef, useState } from "react";
import { useConfirm } from "../components/ui/ConfirmDialog";
import { Page } from "../components/ui/Page";
import { ShowMore } from "../components/ui/ShowMore";
import { api, errMsg } from "../lib/api";
import { useCan } from "../lib/permissions";
import { PatientDetailModal } from "./patients/PatientDetailModal";
import { PatientFormModal } from "./patients/PatientFormModal";
import { PatientsTable } from "./patients/PatientsTable";
import type { Patient } from "./patients/types";
import { usePatientList } from "./patients/usePatientList";
import "./styles/Patients.css";

export default function Patients() {
  const confirm = useConfirm();
  const { patients, loading, error, setError, load, reload, showMore, limit } =
    usePatientList();
  const firstLoad = useRef(true);

  const [query, setQuery] = useState("");
  const [form, setForm] = useState<Patient | "new" | null>(null);
  const [detail, setDetail] = useState<Patient | null>(null);

  const can = useCan();

  // Debounce only while typing: the first load on mount is immediate.
  useEffect(() => {
    const delay = firstLoad.current ? 0 : 250;
    firstLoad.current = false;
    const t = setTimeout(() => load(query), delay);
    return () => clearTimeout(t);
  }, [query, load]);

  async function handleDelete(p: Patient) {
    const ok = await confirm({
      title: "Delete patient",
      message: `Delete patient ${p.full_name} (${p.patient_no})? This cannot be undone.`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await api("cmd_delete_patient", { id: p.id });
      reload();
    } catch (e) {
      setError(errMsg(e));
    }
  }

  return (
    <Page
      title="Patients"
      subtitle={`${patients.length} patient${patients.length !== 1 ? "s" : ""}`}
      actionBtn={
        can("patient.write") ? (
          <button className="save-btn" onClick={() => setForm("new")}>
            + New Patient
          </button>
        ) : undefined
      }
    >
      <div className="toolbar">
        <input
          className="field__input search"
          placeholder="Search by name, patient ID, or phone..."
          value={query}
          dir="auto"
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {error && <div className="error">{error}</div>}

      <PatientsTable
        rows={patients}
        loading={loading}
        onView={setDetail}
        onEdit={setForm}
        onDelete={handleDelete}
      />
      <ShowMore
        count={patients.length}
        limit={limit}
        loading={loading}
        onMore={showMore}
      />

      {form && (
        <PatientFormModal
          patient={form === "new" ? null : form}
          onClose={() => setForm(null)}
          onSaved={reload}
        />
      )}
      {detail && (
        <PatientDetailModal patient={detail} onClose={() => setDetail(null)} />
      )}
    </Page>
  );
}
