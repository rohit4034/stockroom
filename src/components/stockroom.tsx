"use client";
import { useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Boxes,
  CarFront,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
  Check,
  Clock3,
} from "lucide-react";
import { database, inventory, report as getReport, remove } from "@/lib/data";
import {
  money,
  type Entity,
  type LedgerRecord,
  type Report,
  type Vehicle,
} from "@/lib/model";
import { VehiclePhoto } from "./vehicle-photo";
import { Analytics } from "./analytics";
import { RecordForm, type EditSpec } from "./record-form";
import { VehicleDetail } from "./vehicle-detail";

export function Stockroom() {
  const client = database();
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const [signing, setSigning] = useState(false);
  const [tab, setTab] = useState<"overview" | "inventory">("overview");
  const [selected, setSelected] = useState<string | null>(null);
  const [days, setDays] = useState(180);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [report, setReport] = useState<Report>();
  const [rows, setRows] = useState<Vehicle[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<EditSpec>();
  const [deleting, setDeleting] = useState<{
    entity: Entity;
    record: LedgerRecord;
  }>();
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [toast, setToast] = useState("");
  const confirm = useRef<HTMLDialogElement>(null);
  const userId = session?.user.id;
  useEffect(() => {
    if (!client) {
      queueMicrotask(() => setAuthReady(true));
      return;
    }
    let active = true;
    const { data } = client.auth.onAuthStateChange((_event, next) => {
      if (active) {
        setSession(next);
        setAuthReady(true);
      }
    });
    client.auth.getSession().then(({ data, error }) => {
      if (active) {
        setSession(data.session);
        setAuthReady(true);
        if (error) setAuthError("Your session expired. Sign in again.");
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [client]);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    const timer = setTimeout(
      () => {
        setLoading(true);
        setError("");
        Promise.all([getReport(days), inventory(page, q, status)])
          .then(([r, list]) => {
            if (active) {
              setReport(r);
              setRows(list.rows);
              setCount(list.count);
              setLoading(false);
            }
          })
          .catch((reason) => {
            if (active) {
              setError(reason.message);
              setLoading(false);
            }
          });
      },
      q ? 250 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [userId, days, page, q, status, revision]);
  useEffect(() => {
    if (deleting) confirm.current?.showModal();
    else confirm.current?.close();
  }, [deleting]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client) return;
    setSigning(true);
    setAuthError("");
    const fields = new FormData(event.currentTarget);
    try {
      const { error } = await client.auth.signInWithPassword({
        email: String(fields.get("email")).trim(),
        password: String(fields.get("password")),
      });
      if (error)
        setAuthError(
          error.status === 400
            ? "Check your email and password."
            : "Sign-in service unavailable. Try again shortly.",
        );
    } catch {
      setAuthError("Could not reach the sign-in service.");
    } finally {
      setSigning(false);
    }
  }
  async function logout() {
    const result = await client!.auth.signOut();
    if (result.error) {
      setError("Sign-out failed. Please try again.");
      return;
    }
    setSession(null);
    setReport(undefined);
    setRows([]);
    setSelected(null);
    setEditor(undefined);
    setDeleting(undefined);
    setQ("");
    setStatus("all");
    setPage(0);
    setTab("overview");
  }
  function fillDemo(event: React.MouseEvent<HTMLButtonElement>) {
    const form = event.currentTarget.form!;
    (form.elements.namedItem("email") as HTMLInputElement).value =
      "analyst@stockroom.demo";
    (form.elements.namedItem("password") as HTMLInputElement).value =
      "Stockroom-Demo-2026!";
    setAuthError("");
  }
  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    setDeleteError("");
    try {
      await remove(deleting.entity, deleting.record);
      if (deleting.entity === "vehicles") setSelected(null);
      setDeleting(undefined);
      setRevision((r) => r + 1);
      setToast("Record removed. Analytics updated.");
    } catch (reason) {
      setDeleteError(
        reason instanceof Error ? reason.message : "Delete failed",
      );
    } finally {
      setBusy(false);
    }
  }
  function navigate(next: "overview" | "inventory") {
    setTab(next);
    setSelected(null);
    setQ("");
    setStatus("all");
    setPage(0);
  }
  if (!authReady)
    return (
      <div className="boot">
        <div className="wordmark">
          <Boxes />
          stockroom<span>®</span>
        </div>
        <div className="skeleton" />
        <p>Opening your stockroom…</p>
      </div>
    );
  if (!session)
    return (
      <main className="login">
        <section className="login-editorial">
          <div className="wordmark">
            <Boxes />
            stockroom<span>®</span>
          </div>
          <div className="login-title">
            <span className="eyebrow">
              THE INTELLIGENCE BEHIND YOUR INVENTORY
            </span>
            <h1>
              Every car.
              <br />
              Every cost.
              <br />
              <em>Clear.</em>
            </h1>
            <p>
              Know what your stock is earning.
              <br />
              And what it&apos;s costing to stand still.
            </p>
          </div>
          <div className="login-photo">
            <VehiclePhoto vehicle={{ make: "Porsche", model: "Macan" }} />
            <span>
              Real model photography · fictional demonstration inventory
            </span>
          </div>
        </section>
        <section className="login-panel">
          <div>
            <span className="eyebrow">WELCOME TO YOUR NEXT ADVANTAGE</span>
            <h2>Open your stockroom.</h2>
            <p className="muted">
              Inventory and gross-profit analytics, grounded in your
              transactions.
            </p>
            {client ? (
              <form onSubmit={login}>
                {/^http:\/\/(127\.0\.0\.1|localhost):55321/.test(
                  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
                ) && (
                  <button
                    type="button"
                    className="secondary demo-button"
                    onClick={fillDemo}
                  >
                    Fill demo credentials <ArrowDownRight size={15} />
                  </button>
                )}
                <label>
                  Email
                  <input
                    type="email"
                    name="email"
                    autoComplete="username"
                    required
                  />
                </label>
                <label>
                  Password
                  <input
                    type="password"
                    name="password"
                    autoComplete="current-password"
                    required
                  />
                </label>
                {authError && (
                  <div className="error" role="alert">
                    {authError}
                  </div>
                )}
                <button className="primary" disabled={signing}>
                  {signing ? "Signing in…" : "Open stockroom"}
                  <ArrowUpRight size={17} />
                </button>
              </form>
            ) : (
              <div className="error">
                Database not configured. Run npm run setup:local, then restart
                the server.
              </div>
            )}
            <p className="privacy">
              <ShieldCheck size={16} />
              Private account. Database-enforced access.
            </p>
            <span className="demo-note">
              Independent portfolio project · demo data
            </span>
          </div>
        </section>
      </main>
    );
  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <button
          className="wordmark"
          onClick={() => navigate("overview")}
          aria-label="Stockroom overview"
        >
          <Boxes />
          stockroom<span>®</span>
        </button>
        <div className="workspace-name">
          MY DEALERSHIP<span> / </span>
          <strong>Inventory intelligence</strong>
        </div>
        <div className="account">
          <span title={session.user.email}>Private workspace</span>
          <button aria-label="Sign out" onClick={logout}>
            <LogOut size={17} />
          </button>
        </div>
      </header>
      <nav className="main-nav" aria-label="Main navigation">
        <div>
          <button
            className={tab === "overview" ? "active" : ""}
            aria-current={tab === "overview" ? "page" : undefined}
            onClick={() => navigate("overview")}
          >
            <BarChart3 size={16} />
            Overview
          </button>
          <button
            className={tab === "inventory" ? "active" : ""}
            aria-current={tab === "inventory" ? "page" : undefined}
            onClick={() => navigate("inventory")}
          >
            <CarFront size={17} />
            Inventory & ledger
          </button>
        </div>
        <span className="demo-tag">
          <i />
          DEMO TRANSACTIONS
        </span>
      </nav>
      <main id="main">
        {selected ? (
          <VehicleDetail
            key={`${selected}-${revision}`}
            id={selected}
            onBack={() => setSelected(null)}
            onEdit={setEditor}
            onDelete={(entity, record) => {
              setDeleteError("");
              setDeleting({ entity, record });
            }}
          />
        ) : (
          <>
            <div className="page-heading">
              <div>
                <span className="eyebrow">
                  {tab === "overview"
                    ? "A BETTER READ ON YOUR STOCK"
                    : "THE NUMBERS BEHIND EACH VEHICLE"}
                </span>
                <h1>
                  {tab === "overview"
                    ? "Good stock. Better decisions."
                    : "Your inventory, accounted for."}
                </h1>
                <p className="muted">
                  {tab === "overview"
                    ? "Understand the capital on your floor and the profit leaving it."
                    : "Open a vehicle to record costs, complete a sale, or review its margin."}
                </p>
              </div>
              <div className="heading-actions">
                <button
                  className="icon-button"
                  aria-label="Refresh analytics"
                  onClick={() => setRevision((r) => r + 1)}
                >
                  <RefreshCw size={17} />
                </button>
                <button
                  className="primary"
                  onClick={() => setEditor({ entity: "vehicles" })}
                >
                  <Plus size={16} />
                  Add vehicle
                </button>
              </div>
            </div>
            {error && (
              <div className="error" role="alert">
                {error}
                <button onClick={() => setRevision((r) => r + 1)}>
                  Try again
                </button>
              </div>
            )}
            {loading && !report ? (
              <div role="status" aria-label="Loading analytics">
                <div className="metric-grid">
                  {[1, 2, 3, 4].map((i) => (
                    <div className="skeleton metric-skeleton" key={i} />
                  ))}
                </div>
                <div className="skeleton chart-skeleton" />
              </div>
            ) : tab === "overview" && report ? (
              <div
                className={loading ? "report updating" : "report"}
                aria-busy={loading}
              >
                <div className="report-toolbar">
                  <span>
                    <i />
                    Current stock · live from your ledger
                  </span>
                  <label>
                    Sales period
                    <select
                      aria-label="Sales period"
                      value={days}
                      onChange={(e) => setDays(Number(e.target.value))}
                    >
                      <option value={90}>Last 90 days</option>
                      <option value={180}>Last 180 days</option>
                      <option value={365}>Last 365 days</option>
                    </select>
                  </label>
                </div>
                <div className="metric-grid">
                  <div className="metric capital">
                    <span>
                      Capital in stock <Boxes size={17} />
                    </span>
                    <strong>{money(report.summary.capital, true)}</strong>
                    <p>
                      {report.summary.unsold} unsold vehicles · includes
                      preparation
                    </p>
                    <div className="capital-line" />
                  </div>
                  <div className="metric">
                    <span>
                      Realized gross profit <ArrowUpRight size={17} />
                    </span>
                    <strong
                      className={report.realized.profit < 0 ? "negative" : ""}
                    >
                      {money(report.realized.profit, true)}
                    </strong>
                    <p>
                      {report.realized.sold} completed sales in selected period
                    </p>
                  </div>
                  <div className="metric">
                    <span>
                      Gross margin <BarChart3 size={17} />
                    </span>
                    <strong>
                      {report.realized.margin === null
                        ? "—"
                        : `${report.realized.margin}%`}
                    </strong>
                    <p>Total gross profit ÷ sale proceeds</p>
                  </div>
                  <div className="metric">
                    <span>
                      Average time to sell <Clock3 size={17} />
                    </span>
                    <strong>
                      {report.realized.days ?? "—"}
                      <small> days</small>
                    </strong>
                    <p>Acquisition to recorded sale</p>
                  </div>
                </div>
                <Analytics report={report} />
                <section className="attention">
                  <div className="section-heading">
                    <div>
                      <span className="eyebrow">A CLOSER LOOK</span>
                      <h2>Stock worth your attention.</h2>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => {
                        navigate("inventory");
                        setStatus("in_stock");
                      }}
                    >
                      View all stock <ArrowUpRight size={15} />
                    </button>
                  </div>
                  <div className="attention-grid">
                    {report.attention.map((v) => (
                      <button
                        className="attention-card"
                        key={v.id}
                        onClick={() => {
                          setTab("inventory");
                          setSelected(v.id);
                        }}
                      >
                        <div className="attention-photo">
                          <VehiclePhoto vehicle={v} />
                          <span>{v.days_held} DAYS HELD</span>
                        </div>
                        <div>
                          <small>{v.stock_number}</small>
                          <h3>
                            {v.make} {v.model}
                          </h3>
                          <p>
                            {money(v.total_cost)}
                            <span>capital committed</span>
                          </p>
                          <ArrowUpRight size={18} />
                        </div>
                      </button>
                    ))}
                  </div>
                  {!report.attention.length && (
                    <p className="empty-inline">
                      No unsold stock. Add a vehicle to begin tracking capital.
                    </p>
                  )}
                  <p className="photo-note">
                    Model reference photos · exact year, trim and color may
                    differ.
                  </p>
                </section>
              </div>
            ) : tab === "inventory" ? (
              <section className="panel inventory-panel" aria-busy={loading}>
                <div className="inventory-toolbar">
                  <div className="search">
                    <Search size={17} />
                    <input
                      aria-label="Search inventory"
                      placeholder="Make, model or stock number…"
                      value={q}
                      onChange={(e) => {
                        setQ(e.target.value);
                        setPage(0);
                      }}
                    />
                  </div>
                  <label>
                    Status
                    <select
                      aria-label="Inventory status"
                      value={status}
                      onChange={(e) => {
                        setStatus(e.target.value);
                        setPage(0);
                      }}
                    >
                      <option value="all">All vehicles</option>
                      <option value="in_stock">In stock</option>
                      <option value="sold">Sold</option>
                    </select>
                  </label>
                  <span>{count} vehicles</span>
                </div>
                {loading ? (
                  <div
                    className="skeleton list-skeleton"
                    role="status"
                    aria-label="Loading inventory"
                  />
                ) : rows.length ? (
                  <div
                    className="table-scroll"
                    tabIndex={0}
                    role="region"
                    aria-label="Scrollable data table"
                  >
                    <table className="stock-table">
                      <thead>
                        <tr>
                          <th>Vehicle</th>
                          <th>Status</th>
                          <th>Acquired</th>
                          <th>Total cost</th>
                          <th>Sale / asking price</th>
                          <th>Gross profit</th>
                          <th>Days held</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((v) => (
                          <tr key={v.id}>
                            <td>
                              <button
                                className="stock-name"
                                onClick={() => setSelected(v.id)}
                              >
                                <span className="table-photo">
                                  <VehiclePhoto vehicle={v} />
                                </span>
                                <span>
                                  <strong>
                                    {v.make} {v.model}
                                  </strong>
                                  <small>
                                    {v.stock_number} · {v.model_year}
                                  </small>
                                </span>
                              </button>
                            </td>
                            <td>
                              <span className={`badge ${v.status}`}>
                                {v.status === "sold" ? "Sold" : "In stock"}
                              </span>
                            </td>
                            <td>{v.acquired_on}</td>
                            <td>{money(v.total_cost)}</td>
                            <td>
                              {money(v.sale_price ?? v.asking_price)}
                              <small>
                                {v.sale_id ? "Sale proceeds" : "Asking price"}
                              </small>
                            </td>
                            <td
                              className={
                                v.gross_profit !== null && v.gross_profit < 0
                                  ? "negative"
                                  : "positive"
                              }
                            >
                              {money(v.gross_profit)}
                            </td>
                            <td>{v.days_held}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="empty">
                    <Boxes size={28} />
                    <h2>No vehicles found.</h2>
                    <p>Try another search or add your first acquisition.</p>
                    <button
                      className="secondary"
                      onClick={() => {
                        setQ("");
                        setStatus("all");
                      }}
                    >
                      Clear filters
                    </button>
                  </div>
                )}
                <div className="pagination">
                  <span>
                    {count
                      ? `${page * 10 + 1}–${Math.min(page * 10 + 10, count)} of ${count}`
                      : "0 vehicles"}
                  </span>
                  <button
                    aria-label="Previous page"
                    disabled={!page}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    <ChevronLeft size={17} />
                  </button>
                  <button
                    aria-label="Next page"
                    disabled={(page + 1) * 10 >= count}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    <ChevronRight size={17} />
                  </button>
                </div>
              </section>
            ) : null}
          </>
        )}
        <footer>
          <span>
            stockroom<span className="footer-dot">.</span>{" "}
            <small>Every vehicle has a story. Know the numbers.</small>
          </span>
          <a href="/cars/CREDITS.md" target="_blank" rel="noreferrer">
            Photo credits ↗
          </a>
        </footer>
      </main>
      {editor && (
        <RecordForm
          {...editor}
          onClose={() => setEditor(undefined)}
          onSaved={() => {
            setEditor(undefined);
            setRevision((r) => r + 1);
            setToast("Saved. Your ledger and analytics are up to date.");
          }}
        />
      )}
      <dialog
        ref={confirm}
        className="confirm-dialog"
        aria-labelledby="delete-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
          else setDeleting(undefined);
        }}
      >
        <h2 id="delete-title">
          Remove this{" "}
          {deleting?.entity === "vehicles"
            ? "vehicle"
            : deleting?.entity === "costs"
              ? "cost"
              : "sale"}
          ?
        </h2>
        <p>
          This deletes the record and recalculates your analytics.
          {deleting?.entity === "sales"
            ? " The vehicle will return to unsold stock."
            : ""}
        </p>
        {deleteError && (
          <div className="error" role="alert">
            {deleteError}
          </div>
        )}
        <div className="dialog-footer">
          <button
            className="secondary"
            disabled={busy}
            onClick={() => setDeleting(undefined)}
          >
            Keep record
          </button>
          <button className="danger" disabled={busy} onClick={confirmDelete}>
            {busy ? "Removing…" : "Remove record"}
          </button>
        </div>
      </dialog>
      {toast && (
        <div className="toast" role="status">
          <Check size={16} />
          {toast}
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
