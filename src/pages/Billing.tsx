import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CatTabs } from "../components/ui/CatTabs";
import { Page } from "../components/ui/Page";
import { ShowMore } from "../components/ui/ShowMore";
import { STATUS_LABELS, STATUSES } from "./billing/constants";
import { InvoiceDetailModal } from "./billing/InvoiceDetailModal";
import { InvoicesTable } from "./billing/InvoicesTable";
import { useInvoiceDeepLink } from "./billing/useInvoiceDeepLink";
import { useInvoiceList } from "./billing/useInvoiceList";
import "./styles/Billing.css";

export default function Billing() {
  const [searchParams] = useSearchParams();
  const { invoices, loading, error, load, reload, showMore, limit } =
    useInvoiceList();
  const firstLoad = useRef(true);

  const [statusFilter, setStatusFilter] = useState("");
  const [query, setQuery] = useState("");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);

  // Debounce only while typing: the first load on mount is immediate.
  useEffect(() => {
    const delay = firstLoad.current ? 0 : 200;
    firstLoad.current = false;
    const t = setTimeout(() => load(statusFilter, query), delay);
    return () => clearTimeout(t);
  }, [statusFilter, query, load]);

  useInvoiceDeepLink(
    searchParams.get("request"),
    useCallback((id: string) => setDetailId(id), []),
    reload,
    setLinkError,
  );

  return (
    <Page
      title="Billing"
      subtitle={`${invoices.length} invoice${invoices.length !== 1 ? "s" : ""}`}
    >
      <div className="toolbar">
        <CatTabs
          categories={STATUSES}
          categoriesLabels={STATUS_LABELS}
          onSelect={setStatusFilter}
        />
        <input
          className="field__input search"
          placeholder="Search patient, invoice #..."
          value={query}
          dir="auto"
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {(error || linkError) && (
        <div className="error">{error ?? linkError}</div>
      )}

      <InvoicesTable rows={invoices} loading={loading} onView={setDetailId} />
      <ShowMore
        count={invoices.length}
        limit={limit}
        loading={loading}
        onMore={showMore}
      />

      {detailId && (
        <InvoiceDetailModal
          invoiceId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={reload}
        />
      )}
    </Page>
  );
}
