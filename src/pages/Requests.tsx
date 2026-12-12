import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CatTabs } from "../components/ui/CatTabs";
import { Page } from "../components/ui/Page";
import { ShowMore } from "../components/ui/ShowMore";
import { openReportsWindow, openReportWindow } from "../lib/printWindow";
import { STATUS_LABELS, STATUSES } from "./requests/constants";
import { NewRequestModal } from "./requests/NewRequestModal";
import { RequestDetailModal } from "./requests/RequestDetailModal";
import { RequestsTable } from "./requests/RequestsTable";
import { useRequestList } from "./requests/useRequestList";
import "./styles/Requests.css";
import { useCan } from "../lib/permissions";

export default function Requests() {
  const navigate = useNavigate();
  const { requests, loading, error, load, reload, showMore, limit } =
    useRequestList();
  const firstLoad = useRef(true);

  const [statusFilter, setStatusFilter] = useState("");
  const [query, setQuery] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const can = useCan();

  // Debounce only while typing: the first load on mount is immediate.
  useEffect(() => {
    const delay = firstLoad.current ? 0 : 200;
    firstLoad.current = false;
    const t = setTimeout(() => load(statusFilter, query), delay);
    return () => clearTimeout(t);
  }, [statusFilter, query, load]);

  // Drop selections that are no longer in the list (after a filter or search change),
  // so "Print Selected" can't print requests the user can't see.
  useEffect(() => {
    setSelectedIds((prev) => {
      const visible = new Set(requests.map((r) => r.id));
      const next = new Set([...prev].filter((id) => visible.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [requests]);

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function printSelected() {
    openReportsWindow([...selectedIds]);
  }

  return (
    <Page
      title="Lab Requests"
      subtitle={`${requests.length} request${requests.length !== 1 ? "s" : ""}`}
      actionBtn={
        <>
          {selectedIds.size > 0 && (
            <button className="action-btn" onClick={printSelected}>
              Print Selected({selectedIds.size})
            </button>
          )}
          {can("request.create") ? (
            <button className="save-btn" onClick={() => setShowNew(true)}>
              + New Request
            </button>
          ) : undefined}
        </>
      }
    >
      <div className="toolbar">
        <CatTabs
          categories={STATUSES}
          categoriesLabels={STATUS_LABELS}
          onSelect={setStatusFilter}
        />
        <input
          className="field__input search"
          placeholder="Search patient, request #..."
          value={query}
          dir="auto"
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {error && <div className="error">{error}</div>}

      <RequestsTable
        rows={requests}
        loading={loading}
        selectedIds={selectedIds}
        onToggle={toggleSelect}
        onToggleAll={(checked) =>
          setSelectedIds(new Set(checked ? requests.map((r) => r.id) : []))
        }
        onView={setDetailId}
        onResults={(id) => navigate(`/results/${id}`)}
        onPrint={openReportWindow}
      />
      <ShowMore
        count={requests.length}
        limit={limit}
        loading={loading}
        onMore={showMore}
      />

      {showNew && (
        <NewRequestModal onClose={() => setShowNew(false)} onSaved={reload} />
      )}

      {detailId && (
        <RequestDetailModal
          requestId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={reload}
          onPrint={openReportWindow}
        />
      )}
    </Page>
  );
}
