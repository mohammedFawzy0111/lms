import { useT } from "../../i18n/useT";
import { STATUS_KEY, STATUSES } from "./constants";

export function StatusSelect({
	value,
	onChange,
	disabled,
}: {
	value: string;
	onChange: (status: string) => void;
	disabled?: boolean;
}) {
	const t = useT();
	return (
		<select
			className="field__input"
			value={value}
			onChange={(e) => onChange(e.target.value)}
			disabled={disabled}
		>
			{STATUSES.map((s) => (
				<option key={s} value={s}>
					{t(STATUS_KEY[s])}
				</option>
			))}
		</select>
	);
}
