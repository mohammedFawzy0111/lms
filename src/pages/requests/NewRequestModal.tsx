import { useEffect, useState } from "react";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { Segmented } from "../../components/ui/Segmented";
import { api, errMsg } from "../../lib/api";
import { NewPatientFields } from "./NewPatientFields";
import { PatientPicker } from "./PatientPicker";
import { TestPicker } from "./TestPicker";
import type {
	NewPatientForm,
	PatientHit,
	ProfileOption,
	ProfileSummary,
	TestOption,
} from "./types";
import { EMPTY_NEW_PATIENT } from "./types";
import { useT } from "../../i18n/useT";

interface Props {
	onClose: () => void;
	onSaved: () => void;
}

type Mode = "existing" | "new";

/** Everything the backend needs besides who the patient is. */
const emptyOrder = {
	priority: "normal",
	collectionDate: "",
	dueDate: "",
	notes: "",
};

export function NewRequestModal({ onClose, onSaved }: Props) {
	const t = useT();
	const [mode, setMode] = useState<Mode>("existing");
	const [patient, setPatient] = useState<PatientHit | null>(null);
	const [newPatient, setNewPatient] =
		useState<NewPatientForm>(EMPTY_NEW_PATIENT);
	const [order, setOrder] = useState(emptyOrder);

	const [tests, setTests] = useState<TestOption[]>([]);
	const [profiles, setProfiles] = useState<ProfileOption[]>([]);
	const [selected, setSelected] = useState<Set<string>>(new Set());

	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// Load the pickable tests, then expand each active profile into its (active) test ids.
	useEffect(() => {
		let cancelled = false;
		(async () => {
			try {
				const [allTests, list] = await Promise.all([
					api<TestOption[]>("cmd_list_investigations", {
						categoryId: null,
						search: null,
						includeInactive: false,
					}),
					api<ProfileSummary[]>("cmd_list_profiles"),
				]);
				const activeIds = new Set(allTests.map((test) => test.id));
				const expanded = await Promise.all(
					list
						.filter((p) => p.is_active)
						.map(async (p) => {
							const detail = await api<{ investigation_ids: string[] }>(
								"cmd_get_profile",
								{
									id: p.id,
								},
							);
							return {
								id: p.id,
								name: p.name,
								description: p.description,
								test_count: p.test_count,
								investigation_ids: detail.investigation_ids.filter((id) =>
									activeIds.has(id),
								),
							};
						}),
				);
				if (cancelled) return;
				setTests(allTests);
				setProfiles(expanded);
			} catch (e) {
				if (!cancelled) setError(errMsg(e));
			}
		})();
		return () => {
			cancelled = true;
		};
	}, []);

	function toggleTest(id: string) {
		setSelected((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}

	function toggleProfile(p: ProfileOption) {
		setSelected((prev) => {
			const next = new Set(prev);
			const allIn = p.investigation_ids.every((id) => next.has(id));
			p.investigation_ids.forEach((id) =>
				allIn ? next.delete(id) : next.add(id),
			);
			return next;
		});
	}

	const setOrderField = (patch: Partial<typeof emptyOrder>) =>
		setOrder((o) => ({ ...o, ...patch }));

	async function submit() {
		setError(null);
		if (selected.size === 0) return setError(t("requests.err.noTests"));
		if (mode === "existing" && !patient)
			return setError(t("requests.err.noPatient"));
		if (mode === "new" && !newPatient.full_name.trim())
			return setError(t("requests.err.noName"));

		const shared = {
			investigation_ids: Array.from(selected),
			priority: order.priority,
			collection_date: order.collectionDate || null,
			due_date: order.dueDate || null,
			notes: order.notes || null,
		};

		setSaving(true);
		try {
			if (mode === "existing") {
				await api("cmd_create_request", {
					request: { patient_id: patient!.id, ...shared },
				});
			} else {
				await api("cmd_create_patient_with_request", {
					payload: {
						patient: {
							full_name: newPatient.full_name,
							date_of_birth: newPatient.date_of_birth || null,
							age_override: newPatient.age_override,
							gender: newPatient.gender || null,
							phone: newPatient.phone || null,
							address: null,
							email: null,
							referring_physician: null,
							notes: null,
						},
						...shared,
					},
				});
			}
			onSaved();
			onClose();
		} catch (e) {
			setError(errMsg(e));
			setSaving(false);
		}
	}

	return (
		<Modal
			size="wide"
			title={t("requests.new.title")}
			onClose={onClose}
			footer={
				<>
					<button className="action-btn" onClick={onClose}>
						{t("common.cancel")}
					</button>
					<button className="save-btn" onClick={submit} disabled={saving}>
						{saving ? t("requests.creating") : t("requests.create")}
					</button>
				</>
			}
		>
			<div className="stack">
				{error && <div className="error">{error}</div>}

				<Segmented<Mode>
					value={mode}
					onChange={setMode}
					options={[
						{ value: "existing", label: t("requests.mode.existing") },
						{ value: "new", label: t("requests.mode.new") },
					]}
				/>

				{mode === "existing" ? (
					<PatientPicker selected={patient} onSelect={setPatient} />
				) : (
					<NewPatientFields
						value={newPatient}
						onChange={(patch) => setNewPatient((p) => ({ ...p, ...patch }))}
					/>
				)}

				<div className="modal-grid">
					<Field label={t("common.priority")}>
						<select
							className="field__input"
							value={order.priority}
							onChange={(e) => setOrderField({ priority: e.target.value })}
						>
							<option value="normal">{t("common.normal")}</option>
							<option value="urgent">{t("common.urgent")}</option>
						</select>
					</Field>
					<Field label={t("requests.collectionDate")}>
						<input
							className="field__input"
							type="date"
							value={order.collectionDate}
							onChange={(e) =>
								setOrderField({ collectionDate: e.target.value })
							}
							dir="ltr"
						/>
					</Field>
					<Field label={t("requests.dueDate")}>
						<input
							className="field__input"
							type="date"
							value={order.dueDate}
							onChange={(e) => setOrderField({ dueDate: e.target.value })}
							dir="ltr"
						/>
					</Field>
					<Field label={t("common.notes")}>
						<input
							className="field__input"
							value={order.notes}
							onChange={(e) => setOrderField({ notes: e.target.value })}
						/>
					</Field>
				</div>

				<TestPicker
					tests={tests}
					profiles={profiles}
					selected={selected}
					onToggleTest={toggleTest}
					onToggleProfile={toggleProfile}
				/>
			</div>
		</Modal>
	);
}
