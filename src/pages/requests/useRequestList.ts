import { useCallback, useRef, useState } from "react";
import { PAGE_SIZE } from "../../components/ui/ShowMore";
import { api, errMsg } from "../../lib/api";
import type { LabRequest } from "./types";

/**
 * Owns the requests table data. Remembers the last status/search so `reload()`
 * refreshes the view the user is looking at, and drops out-of-order responses.
 */
export function useRequestList() {
	const [requests, setRequests] = useState<LabRequest[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const last = useRef({ status: "", q: "", limit: PAGE_SIZE });
	const [limit, setLimit] = useState(PAGE_SIZE);
	const seq = useRef(0);

	const load = useCallback(async (status: string, q: string, n = PAGE_SIZE) => {
		last.current = { status, q, limit: n };
		setLimit(n);
		const id = ++seq.current;
		setLoading(true);
		setError(null);
		try {
			const rows = await api<LabRequest[]>("cmd_list_requests", {
				status: status || null,
				search: q.trim() || null,
				limit: n,
			});
			if (id === seq.current) setRequests(rows);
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
		() =>
			load(last.current.status, last.current.q, last.current.limit + PAGE_SIZE),
		[load],
	);

	return { requests, loading, error, load, reload, showMore, limit };
}
