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
import { useT, useTp } from "../i18n/useT";

export default function Patients() {
	const t = useT();
	const tp = useTp();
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
		const timer = setTimeout(() => load(query), delay);
		return () => clearTimeout(timer);
	}, [query, load]);

	async function handleDelete(p: Patient) {
		const ok = await confirm({
			title: t("patients.delete.title"),
			message: t("patients.delete.message", {
				name: p.full_name,
				no: p.patient_no,
			}),
			confirmLabel: t("common.delete"),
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
			title={t("nav.patients")}
			subtitle={tp("patients.count", patients.length)}
			actionBtn={
				can("patient.write") ? (
					<button className="save-btn" onClick={() => setForm("new")}>
						{t("patients.new")}
					</button>
				) : undefined
			}
		>
			<div className="toolbar">
				<input
					className="field__input search"
					placeholder={t("patients.search")}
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
