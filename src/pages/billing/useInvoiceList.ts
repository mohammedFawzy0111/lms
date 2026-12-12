import { useCallback, useRef, useState } from "react";
import { PAGE_SIZE } from "../../components/ui/ShowMore";
import { api, errMsg } from "../../lib/api";
import type { Invoice } from "./types";

/**
 * Owns the invoices table data. Remembers the last status/search so `reload()`
 * refreshes the view the user is looking at, and drops out-of-order responses.
 */
export function useInvoiceList() {
	const [invoices, setInvoices] = useState<Invoice[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const last = useRef({ status: "", q: "", limit: PAGE_SIZE });
	const [limit, setLimit] = useState(PAGE_SIZE);
	const seq = useRef(0);

	const load = useCallback(
		async (status: string, q: string, n = PAGE_SIZE) => {
		last.current = { status, q, limit: n };
		setLimit(n);
		const id = ++seq.current;
		setLoading(true);
		setError(null);
		try {
			const rows = await api<Invoice[]>("cmd_list_invoices", {
				status: status || null,
				search: q.trim() || null,
				limit: n,
			});
			if (id === seq.current) setInvoices(rows);
		} catch (e) {
			if (id === seq.current) setError(errMsg(e));
		} finally {
			if (id === seq.current) setLoading(false);
		}
	}, []);

	const reload = useCallback(
		() => load(last.current.status, last.current.q, last.current.limit),
		[load],
	);
	const showMore = useCallback(
		() => load(last.current.status, last.current.q, last.current.limit + PAGE_SIZE),
		[load],
	);

	return { invoices, loading, error, load, reload, showMore, limit };
}
