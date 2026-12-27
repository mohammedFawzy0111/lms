import { useT } from "../../i18n/useT";

export const PAGE_SIZE = 100;

/**
 * Footer for a list that was fetched with a row limit. When the list came back full
 * there may be more rows, so offer to fetch another page; otherwise render nothing.
 */
export function ShowMore({
	count,
	limit,
	loading,
	onMore,
}: {
	count: number;
	limit: number;
	loading: boolean;
	onMore: () => void;
}) {
	const t = useT();
	if (count < limit) return null;
	return (
		<div
			style={{ display: "flex", justifyContent: "center", padding: "12px 0" }}
		>
			<button
				type="button"
				className="action-btn"
				onClick={onMore}
				disabled={loading}
			>
				{loading ? t("common.loading") : t("common.showMore", { count })}
			</button>
		</div>
	);
}
