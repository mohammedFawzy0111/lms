import { useState } from "react";
import { Field } from "../../components/ui/Field";
import { Segmented } from "../../components/ui/Segmented";
import { money } from "../../lib/format";
import type { ProfileOption, TestOption } from "./types";
import { useT, useTp } from "../../i18n/useT";

interface Props {
	tests: TestOption[];
	profiles: ProfileOption[];
	/** Ids of every selected investigation, whether picked directly or via a profile. */
	selected: Set<string>;
	onToggleTest: (id: string) => void;
	onToggleProfile: (profile: ProfileOption) => void;
}

type Tab = "profiles" | "individual";

export function TestPicker({
	tests,
	profiles,
	selected,
	onToggleTest,
	onToggleProfile,
}: Props) {
	const t = useT();
	const tp = useTp();
	const [tab, setTab] = useState<Tab>("profiles");

	const total = tests
		.filter((test) => selected.has(test.id))
		.reduce((sum, test) => sum + test.cost, 0);
	const isProfileChecked = (p: ProfileOption) =>
		p.investigation_ids.length > 0 &&
		p.investigation_ids.every((id) => selected.has(id));

	return (
		<Field>
			<div className="section-head">
				<span className="field__label">
					{t("requests.tests.select", {
						selected: selected.size,
						total: money(total),
					})}
				</span>
				<Segmented<Tab>
					value={tab}
					onChange={setTab}
					options={[
						{ value: "profiles", label: t("requests.tests.profiles") },
						{ value: "individual", label: t("requests.tests.individual") },
					]}
				/>
			</div>

			<div className="test-picker">
				{tab === "profiles" ? (
					profiles.length === 0 ? (
						<p className="test-picker__empty">
							{t("requests.tests.noProfiles")}
						</p>
					) : (
						profiles.map((p) => (
							<label key={p.id} className="test-picker__item">
								<input
									type="checkbox"
									checked={isProfileChecked(p)}
									onChange={() => onToggleProfile(p)}
								/>
								<span className="grow">
									<strong>{p.name}</strong>
									{p.description && (
										<span className="cell-muted"> {p.description}</span>
									)}
								</span>
								<span className="badge-count">
									{tp("requests.testCount", p.test_count)}
								</span>
							</label>
						))
					)
				) : (
					tests.map((test) => (
						<label key={test.id} className="test-picker__item">
							<input
								type="checkbox"
								checked={selected.has(test.id)}
								onChange={() => onToggleTest(test.id)}
							/>
							<span className="cell-id">{test.test_code}</span>
							<span className="grow">{test.test_name}</span>
							<span className="cell-muted">{money(test.cost)}</span>
						</label>
					))
				)}
			</div>
		</Field>
	);
}
