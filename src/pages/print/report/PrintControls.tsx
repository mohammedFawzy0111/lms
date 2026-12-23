import { type TKey } from "../../../i18n";
import { useT } from "../../../i18n/useT";
import type { Margins, PrintMode } from "./types";

export function ModeSwitch({
	mode,
	onChange,
}: {
	mode: PrintMode;
	onChange: (m: PrintMode) => void;
}) {
	const t = useT();
	const options: [PrintMode, string][] = [
		["full", t("print.mode.full")],
		["template", t("print.mode.template")],
	];
	return (
		<div
			className="print-switch"
			role="group"
			aria-label={t("print.paperType")}
		>
			{options.map(([value, label]) => (
				<button
					key={value}
					className={`print-switch__btn${mode === value ? " print-switch__btn--on" : ""}`}
					aria-pressed={mode === value}
					onClick={() => onChange(value)}
				>
					{label}
				</button>
			))}
		</div>
	);
}

const SIDES: [keyof Margins, TKey][] = [
	["top", "print.margin.top"],
	["bottom", "print.margin.bottom"],
	["left", "print.margin.left"],
	["right", "print.margin.right"],
];

/** Margin inputs for preprinted paper, in millimetres. */
export function MarginControls({
	margins,
	onChange,
	onReset,
}: {
	margins: Margins;
	onChange: (side: keyof Margins, mm: number) => void;
	onReset: () => void;
}) {
	const t = useT();
	return (
		<>
			<span className="print-hint">{t("print.margin.hint")}</span>
			{SIDES.map(([side, label]) => (
				<label key={side} className="print-margin">
					{t(label)}
					<input
						type="number"
						min={0}
						max={100}
						value={margins[side]}
						onChange={(e) => onChange(side, e.target.valueAsNumber)}
					/>
				</label>
			))}
			<button className="print-btn print-btn--small" onClick={onReset}>
				{t("print.reset")}
			</button>
		</>
	);
}
