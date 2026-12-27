import { useEffect, useState } from "react";
import { Field } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { api, errMsg } from "../../lib/api";
import type {
	Investigation,
	NewProfile,
	Profile,
	ProfileWithTests,
} from "./types";
import { useT } from "../../i18n/useT";

interface Props {
	/** null = create a new profile */
	profile: Profile | null;
	onClose: () => void;
	onSaved: () => void;
}

export function ProfileFormModal({ profile, onClose, onSaved }: Props) {
	const t = useT();
	const isEdit = !!profile;
	const [name, setName] = useState(profile?.name ?? "");
	const [description, setDescription] = useState(profile?.description ?? "");
	const [allTests, setAllTests] = useState<Investigation[]>([]);
	const [selected, setSelected] = useState<Set<string>>(new Set());
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		(async () => {
			try {
				const [tests, detail] = await Promise.all([
					api<Investigation[]>("cmd_list_investigations", {
						categoryId: null,
						search: null,
						includeInactive: false,
					}),
					profile
						? api<ProfileWithTests>("cmd_get_profile", { id: profile.id })
						: Promise.resolve(null),
				]);
				if (cancelled) return;
				setAllTests(tests);
				if (detail) setSelected(new Set(detail.investigation_ids));
			} catch (e) {
				if (!cancelled) setError(errMsg(e));
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [profile]);

	function toggleTest(id: string) {
		setSelected((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}

	async function submit() {
		setSaving(true);
		setError(null);
		const payload: NewProfile = {
			name,
			description: description || null,
			investigation_ids: Array.from(selected),
		};
		try {
			if (profile)
				await api("cmd_update_profile", { id: profile.id, profile: payload });
			else await api("cmd_create_profile", { profile: payload });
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
			title={
				profile ? t("inv.prof.edit", { name: profile.name }) : t("inv.prof.new")
			}
			onClose={onClose}
			footer={
				<>
					<button className="action-btn" onClick={onClose}>
						{t("common.cancel")}
					</button>
					<button
						className="save-btn"
						onClick={submit}
						disabled={saving || !name.trim() || selected.size === 0}
					>
						{saving
							? t("common.saving")
							: isEdit
								? t("common.saveChanges")
								: t("inv.prof.create")}
					</button>
				</>
			}
		>
			<div className="stack">
				{error && <div className="error">{error}</div>}

				<div className="modal-grid">
					<Field label={t("inv.prof.name")}>
						<input
							className="field__input"
							value={name}
							onChange={(e) => setName(e.target.value)}
							placeholder="CBC"
						/>
					</Field>
					<Field label={t("common.description")}>
						<input
							className="field__input"
							value={description}
							onChange={(e) => setDescription(e.target.value)}
							placeholder="Complete Blood Count"
						/>
					</Field>
				</div>

				<Field label={t("inv.prof.select", { count: selected.size })}>
					<div className="test-picker">
						{allTests.map((test) => (
							<label key={test.id} className="test-picker__item">
								<input
									type="checkbox"
									checked={selected.has(test.id)}
									onChange={() => toggleTest(test.id)}
								/>
								<span className="font-mono cell-muted" dir="ltr">
									{test.test_code}
								</span>
								<span dir="auto">{test.test_name}</span>
							</label>
						))}
					</div>
				</Field>
			</div>
		</Modal>
	);
}
