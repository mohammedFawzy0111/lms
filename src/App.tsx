import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import RequirePerm from "./components/RequirePerm";
import Shell from "./components/Shell";
import TitleBar from "./components/TitleBar";
import Login from "./pages/Login";
import { useAuthStore } from "./stores/authStore";
import { useRegionalKey, useSettingsStore } from "./stores/settingsStore";
import "./components/styles/AppFrame.css";
import { useT } from "./i18n/useT";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const Settings = lazy(() => import("./pages/Settings"));
const Users = lazy(() => import("./pages/Users"));
const Patients = lazy(() => import("./pages/Patients"));
const Investigations = lazy(() => import("./pages/Investigations"));
const Requests = lazy(() => import("./pages/Requests"));
const Results = lazy(() => import("./pages/Results"));
const PrintReport = lazy(() => import("./pages/PrintReports"));
const Billing = lazy(() => import("./pages/Billing"));
const PrintReceipt = lazy(() => import("./pages/PrintReceipt"));

function Loading() {
  const t = useT();
  return <div className="loading">{t("common.loading")}</div>;
}

export default function App() {
  const session = useAuthStore((s) => s.session);
  const loadSettings = useSettingsStore((s) => s.load);
  const regionalKey = useRegionalKey();

  const validate = useAuthStore((s) => s.validate);
  const sessionId = session?.id;

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  // Keep the session honest: check on start, every minute, and when the window regains focus.
  useEffect(() => {
    if (!sessionId) return;
    validate();
    const timer = setInterval(validate, 60_000);
    window.addEventListener("focus", validate);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", validate);
    };
  }, [sessionId, validate]);

  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        {/* Print routes: no shell, no auth check */}
        <Route
          path="/print/:requestId"
          element={<PrintReport key={regionalKey} />}
        />
        <Route
          path="/receipt/:paymentId"
          element={<PrintReceipt key={regionalKey} />}
        />
        <Route path="/print" element={<PrintReport key={regionalKey} />} />

        {/* Main app */}
        <Route
          path="*"
          element={
            <div className="app-frame">
              <TitleBar />
              <div className="app-body">
                <Routes>
                  {!session ? (
                    <>
                      <Route path="/login" element={<Login />} />
                      <Route
                        path="*"
                        element={<Navigate to="/login" replace />}
                      />
                    </>
                  ) : (
                    <Route element={<Shell />}>
                      <Route path="/" element={<Dashboard />} />
                      <Route path="/requests" element={<Requests />} />
                      <Route path="/results/:requestId" element={<Results />} />
                      <Route path="/patients" element={<Patients />} />
                      <Route
                        path="/investigations"
                        element={<Investigations />}
                      />
                      <Route
                        path="/billing"
                        element={
                          <RequirePerm perm="billing.read">
                            <Billing />
                          </RequirePerm>
                        }
                      />
                      <Route
                        path="/users"
                        element={
                          <RequirePerm perm="users.manage">
                            <Users />
                          </RequirePerm>
                        }
                      />
                      <Route path="/settings" element={<Settings />} />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Route>
                  )}
                </Routes>
              </div>
            </div>
          }
        />
      </Routes>
    </Suspense>
  );
}
