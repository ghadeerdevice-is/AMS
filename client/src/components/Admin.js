import { AdminLoginPage } from "./AdminLogin.js";
import { Button, Input, PageContainer, PageHeader, Select, Textarea, Modal, serviceCategories } from "./Shared.js";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { adminRequest, useAdminStore, AuthError, refreshCatalog, ADMIN_KEYS } from "./AdminData.js";
import { useSearchParams } from "react-router-dom";
import { Plane, LayoutDashboard, Megaphone, Briefcase, FileSearch, Users, RefreshCw, ExternalLink } from "lucide-react";
const statusGroups = [
  {
    label: "Scheduled / on time",
    statuses: ["Scheduled", "On Time"],
    color: "#2450d6",
  },
  {
    label: "Departed / landed",
    statuses: ["Departed", "Arrived", "Landed"],
    color: "#7da2f8",
  },
  {
    label: "Boarding",
    statuses: ["Boarding"],
    color: "#107c7b",
  },
  {
    label: "Delayed / cancelled",
    statuses: ["Delayed", "Cancelled"],
    color: "#d18400",
  },
];
function summarizeFlights(flights) {
  const windows = ["00–04", "04–08", "08–12", "12–16", "16–20", "20–24"].map(
    (label) => ({
      label,
      count: 0,
    }),
  );
  let missingTimes = 0;
  for (const flight of flights) {
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(flight.departTime)) {
      windows[Math.floor(Number(flight.departTime.slice(0, 2)) / 4)].count++;
    } else {
      missingTimes++;
    }
  }
  return {
    windows,
    missingTimes,
    statuses: statusGroups.map((group) => ({
      ...group,
      count: flights.filter((flight) => group.statuses.includes(flight.status))
        .length,
    })),
  };
}
function FlightStatistics({ flights, view }) {
  const { windows, missingTimes, statuses } = summarizeFlights(flights);
  const max = Math.max(1, ...windows.map((window) => window.count));
 const colorOf = (group) =>
  group.label === "Scheduled / on time"
    ? "var(--c-primary)"
    : group.label === "Delayed / cancelled"
      ? "#DC2626"
      : group.label === "Boarding"
        ? "var(--c-success)"
        : group.color;
  return view === "time" ? (
    <section
      className="card admin-time-card p-5"
      aria-labelledby="flight-times-title"
    >
      <h2 id="flight-times-title" className="text-lg font-semibold">
        Flights by time of day
      </h2>
      <p className="text-xs text-secondary">
        Flight records per 4-hour window · local departure time
      </p>
      <ul className="hbar-chart" aria-label="Flights by departure time">
  {windows.map((window) => (
    <li
      key={window.label}
      aria-label={`${window.label}: ${window.count} flights`}
    >
      <span className="hbar-label" aria-hidden="true">
        {window.label}
      </span>
      <div className="hbar-track" aria-hidden="true">
        <div
          className="hbar-fill"
          style={{ width: `${(window.count / max) * 100}%` }}
        />
      </div>
      <strong className="hbar-count" aria-hidden="true">
        {window.count}
      </strong>
    </li>
  ))}
</ul>
      {!flights.length && (
        <p className="mt-4 text-xs text-muted">No flight records to display.</p>
      )}
      {missingTimes > 0 && (
        <p className="mt-4 text-xs text-muted">
          {missingTimes} records have no valid departure time and are not shown
          above.
        </p>
      )}
    </section>
  ) : (
    <section className="card p-5" aria-labelledby="flight-status-title">
      <h2 id="flight-status-title" className="text-lg font-semibold">
        Flight status
      </h2>
      <p className="text-xs text-secondary">
        Share of {flights.length} flight records
      </p>
      <div aria-hidden="true" style={{ display: "flex", gap: 2, height: 26, margin: "16px 0", borderRadius: 8, overflow: "hidden", background: "var(--c-line)" }}>
        {statuses.filter((group) => group.count > 0).map((group) => (
          <div key={group.label} title={`${group.label}: ${group.count}`} style={{ flex: group.count, background: colorOf(group) }} />
        ))}
      </div>
      <ul aria-label="Flight status totals" style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 20 }}>
        {statuses.map((group) => (
          <li key={group.label} className="flex items-center gap-2 text-xs">
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: colorOf(group) }} aria-hidden="true" />
            <span>{group.label}</span>
            <strong className="tabular-nums">{group.count}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}
const emptyLeg = (from = "") => ({
  from,
  to: "",
  departTime: "",
  arriveTime: "",
  durationMin: 0,
  aircraft: "",
  terminalFrom: "",
  terminalTo: "",
});
function FlightRouteEditor({ legs, onChange, disabled }) {
  const update = (index, key, value) =>
    onChange(
      legs.map((leg, i) =>
        i === index
          ? {
              ...leg,
              [key]: value,
            }
          : leg,
      ),
    );
  return (
    <fieldset disabled={disabled} className="space-y-4">
      <legend className="mb-2 font-semibold">Route and schedule</legend>
      <p className="text-xs text-secondary">
        Use local airport times. Enter each flight segment’s duration
        separately; total journey time includes connection waits.
      </p>
      {legs.map((leg, index) => (
        <fieldset key={index} className="rounded-xl border border-line p-4">
          <legend className="px-1 text-sm font-medium">
            Segment {index + 1}
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ["from", "Departure airport code", "text"],
              ["to", "Arrival airport code", "text"],
              ["departTime", "Departure time", "time"],
              ["arriveTime", "Arrival time", "time"],
              ["durationMin", "Flight duration (minutes)", "number"],
              ["aircraft", "Aircraft", "text"],
              ["terminalFrom", "Departure terminal", "text"],
              ["terminalTo", "Arrival terminal", "text"],
              ...(index < legs.length - 1
                ? [["layoverMin", "Connection wait (minutes)", "number"]]
                : []),
            ].map(([key, label, type]) => (
              <Input
                key={key}
                id={`segment-${index}-${key}`}
                label={label}
                type={type}
                value={leg[key] ?? ""}
                required={!["terminalFrom", "terminalTo"].includes(key)}
                min={type === "number" ? 1 : undefined}
                max={type === "number" ? 2880 : undefined}
                maxLength={
                  ["from", "to"].includes(key)
                    ? 3
                    : key === "aircraft"
                      ? 100
                      : 50
                }
                onChange={(event) =>
                  update(
                    index,
                    key,
                    type === "number"
                      ? Number(event.target.value)
                      : event.target.value,
                  )
                }
              />
            ))}
          </div>
          {legs.length > 1 && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="mt-3"
              onClick={() => onChange(legs.filter((_, i) => i !== index))}
            >
              Remove segment {index + 1}
            </Button>
          )}
        </fieldset>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled || legs.length >= 6}
        onClick={() => onChange([...legs, emptyLeg(legs.at(-1)?.to)])}
      >
        Add connection
      </Button>
    </fieldset>
  );
}
const deletionLabels = {
  flights: "flight",
  services: "service",
  notices: "announcement",
  bookings: "booking",
  reports: "lost-and-found report",
  users: "account",
};
const sections = [
  ["overview", "Overview", LayoutDashboard],
  ["flights", "Flights", Plane],
  ["services", "Services", Briefcase],
  ["notices", "Announcements", Megaphone],
  ["bookings", "Bookings", Briefcase],
  ["reports", "Lost & found", FileSearch],
  ["users", "Accounts", Users],
];
const columns = {
  flights: [
    ["flightNumber", "Flight"],
    ["route", "Route"],
    ["date", "Date"],
    ["departTime", "Departure"],
    ["gate", "Gate"],
    ["status", "Status"],
  ],
  services: [
    ["title", "Service"],
    ["category", "Category"],
    ["location", "Location"],
    ["hours", "Hours"],
  ],
  notices: [
    ["title", "Title"],
    ["message", "Message"],
    ["level", "Level"],
    ["published", "Published"],
  ],
  bookings: [
   
    ["flightLabel", "Flight"],
    ["passenger", "Passenger"],
    ["total", "Total (USD)"],
    ["status", "Status"],
  ],
  reports: [
    ["imageUrl", "Photo"],
    ["itemName", "Item"],
    ["kind", "Type"],
    ["location", "Location"],
    ["contact", "Contact"],
    ["status", "Status"],
  ],
  users: [
    ["fullName", "Name"],
    ["email", "Email"],
    ["createdAt", "Registered"],
  ],
};
const cabinClasses = ["Economy", "Premium Economy", "Business", "First Class"];
const newRecords = {
  flights: {
    id: "new",
    status: "Scheduled",
    gate: "",
    price: "",
    cabinClasses: ["Economy"],
    legs: [emptyLeg()],
    refundable: false,
    baggageIncluded: false,
    carryOnKg: 0,
    checkedBags: 0,
    checkedKg: 0,
    meal: "Not specified",
  },
  services: {
    id: "new",
    category: "Facilities",
    icon: "info",
    color: "#4C7BF0",
    floor: "",
  },
};
const fields = {
  flights: [
    {
      key: "flightNumber",
      label: "Flight number",
      max: 20,
    },
    {
      key: "airlineCode",
      label: "Airline code",
      max: 3,
    },
    {
      key: "date",
      label: "Date",
      type: "date",
    },
    {
      key: "status",
      label: "Status",
      options: [
        "Scheduled",
        "On Time",
        "Delayed",
        "Boarding",
        "Departed",
        "Arrived",
        "Landed",
        "Cancelled",
      ],
    },
    {
      key: "gate",
      label: "Gate",
      max: 20,
      optional: true,
    },
    {
      key: "price",
      label: "Price per seat (USD)",
      type: "number",
      max: 1000000,
    },
    {
      key: "refundable",
      label: "Refundable",
      options: ["No", "Yes"],
    },
    {
      key: "baggageIncluded",
      label: "Baggage included",
      options: ["No", "Yes"],
    },
    {
      key: "carryOnKg",
      label: "Carry-on allowance (kg)",
      type: "number",
      max: 100,
    },
    {
      key: "checkedBags",
      label: "Checked bags",
      type: "number",
      max: 10,
    },
    {
      key: "checkedKg",
      label: "Checked baggage allowance (kg)",
      type: "number",
      max: 200,
    },
    {
      key: "meal",
      label: "Meal",
      max: 100,
    },
    {
      key: "bookingClass",
      label: "Booking class",
      max: 20,
      optional: true,
    },
  ],
  services: [
    {
      key: "title",
      label: "Service name",
      max: 100,
    },
    {
      key: "description",
      label: "Description",
      type: "textarea",
      max: 1000,
    },
    {
      key: "category",
      label: "Category",
      options: serviceCategories.filter((category) => category !== "All"),
    },
    {
      key: "location",
      label: "Location",
      max: 200,
    },
    {
      key: "hours",
      label: "Opening hours",
      max: 200,
    },
    {
      key: "icon",
      label: "Icon",
      options: [
        "info",
        "shopping-bag",
        "armchair",
        "utensils",
        "wifi",
        "moon-star",
        "plug-zap",
        "heart-pulse",
        "refresh-cw",
        "accessibility",
        "credit-card",
        "baby",
        "luggage",
        "bus",
        "square-parking",
        "car",
      ],
    },
    {
      key: "color",
      label: "Icon color",
      type: "color",
    },
    {
      key: "floor",
      label: "Map floor (optional)",
      options: ["", "departures", "arrivals", "lounges", "parking"],
      optional: true,
    },
  ],
  notices: [
    {
      key: "title",
      label: "Title",
      max: 100,
    },
    {
      key: "message",
      label: "Message",
      type: "textarea",
      max: 600,
    },
    {
      key: "level",
      label: "Level",
      options: ["info", "warning"],
    },
    {
      key: "published",
      label: "Visibility",
      options: ["Draft", "Published"],
    },
  ],
  bookings: [
    {
      key: "status",
      label: "Status",
      options: ["Confirmed", "Cancelled"],
    },
  ],
  reports: [
    {
      key: "status",
      label: "Status",
      options: [
        "Submitted",
        "Under Review",
        "Potential Match",
        "Resolved",
        "Closed",
      ],
    },
  ],
};
function AdminPage() {
  const user = useAdminStore((s) => s.user);
  const [params, setParams] = useSearchParams();
  const section = sections.some(([key]) => key === params.get("section"))
    ? params.get("section")
    : "overview";
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState(null);
  const [formError, setFormError] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const navigate = (key) => {
    setParams({
      section: key,
    });
    setQuery("");
    setStatus("");
    setPage(1);
  };
  async function load() {
    setBusy(true);
    setError("");
    try {
      setData(await adminRequest("admin/workspace"));
    } catch (error) {
      if (error instanceof AuthError && [401, 403].includes(error.status)) {
        setData(null);
        setEditor(null);
        setDeleting(null);
      }
      setError(
        error instanceof Error ? error.message : "Could not load workspace.",
      );
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    setData(null);
    setEditor(null);
    setDeleting(null);
    if (user?.isAdmin) {
      void load();
    }
  }, [user?.sub, user?.isAdmin]);
  useEffect(() => {
    const sync = (event) => {
      if (user?.isAdmin && ADMIN_KEYS.includes(event.key)) void load();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [user?.sub, user?.isAdmin]);
  const dirty = editor && JSON.stringify(editor.values) !== editor.initial;
  useEffect(() => {
    const protect = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    if (dirty || saving) {
      window.addEventListener("beforeunload", protect);
    }
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty, saving]);
  function edit(kind, row) {
    const values = Object.fromEntries(
      fields[kind].map((field) => [
        field.key,
        field.key === "published"
          ? row.published
            ? "Published"
            : "Draft"
          : ["refundable", "baggageIncluded"].includes(field.key)
            ? row[field.key]
              ? "Yes"
              : "No"
            : String(row[field.key] ?? ""),
      ]),
    );
    if (kind === "flights") {
      values.legs = JSON.stringify(row.legs);
      values.cabinClasses = JSON.stringify(row.cabinClasses);
    }
    setEditor({
      kind,
      row,
      values,
      initial: JSON.stringify(values),
      revision: data.revision,
    });
    setFormError("");
  }
  function close() {
    if (!saving && (!dirty || window.confirm("Discard unsaved changes?"))) {
      setEditor(null);
    }
  }
  async function save(event) {
    event.preventDefault();
    if (!editor || saving) {
      return;
    }
    setSaving(true);
    setFormError("");
    const patch = {
      ...editor.values,
    };
    if (editor.kind === "notices") {
      patch.published = patch.published === "Published";
    }
    if (editor.kind === "flights") {
      patch.legs = JSON.parse(patch.legs);
      patch.cabinClasses = JSON.parse(patch.cabinClasses);
      for (const key of ["price", "carryOnKg", "checkedBags", "checkedKg"]) {
        patch[key] = Number(patch[key]);
      }
      for (const key of ["refundable", "baggageIncluded"]) {
        patch[key] = patch[key] === "Yes";
      }
    }
    if (editor.kind === "services" && !patch.floor) {
      patch.floor = null;
    }
    try {
      await adminRequest(
        `admin/${editor.kind}/${encodeURIComponent(editor.row.id)}`,
        {
          revision: editor.revision,
          patch,
        },
        editor.row.id === "new" ? "POST" : "PUT",
      );
      setEditor(null);
      toast.success(
        editor.row.id === "new"
          ? "Record added."
          : "Changes saved.",
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Save failed.";
      setFormError(message);
      setError(message);
      setSaving(false);
      return;
    }
    await refreshAfterChange();
    setSaving(false);
  }
  async function refreshAfterChange() {
    const results = await Promise.allSettled([
      load(),
      refreshCatalog(),
    ]);
    if (results.some((result) => result.status === "rejected")) {
      setError(
        "Your change was saved, but some views could not refresh. Use Refresh to retry.",
      );
    }
  }
  async function remove() {
    if (!deleting || saving) {
      return;
    }
    setSaving(true);
    setDeleteError("");
    try {
      await adminRequest(
        `admin/${deleting.kind}/${encodeURIComponent(deleting.row.id)}`,
        {
          revision: deleting.revision,
          ...(deleting.kind === "users"
            ? {
                confirmation: deleteConfirmation,
              }
            : {}),
        },
        "DELETE",
      );
      setDeleting(null);
      toast.success(
        `${deletionLabels[deleting.kind][0].toUpperCase()}${deletionLabels[deleting.kind].slice(1)} deleted.`,
      );
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Delete failed.");
      setSaving(false);
      return;
    }
    await refreshAfterChange();
    setSaving(false);
  }
  if (!user?.isAdmin) return <AdminLoginPage />;
  const title = sections.find(([key]) => key === section)[1];
  const rows =
    !data || section === "overview"
      ? []
      : data[section].map((row) => ({
          ...row,
          ...("origin" in row
            ? {
                route: `${row.origin} → ${row.destination}`,
              }
            : {}),
          ...("flightId" in row
            ? {
                flightLabel:
                  data.flights.find((f) => f.id === row.flightId)
                    ?.flightNumber || row.flightId,
                passenger: row.passengers
                  ?.map((p) => `${p.firstName} ${p.lastName}`)
                  .join(", "),
              }
            : {}),
        }));
  const matches = rows.filter(
    (row) =>
      (!status || row.status === status) &&
      columns[section].some(([key]) =>
        String(row[key] ?? "")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      ),
  );
  const lastPage = Math.max(1, Math.ceil(matches.length / 12)),
    currentPage = Math.min(page, lastPage);
  function exportCsv() {
    if (section === "overview") {
      return;
    }
    const cols = columns[section];
    const escape = (value) => {
      let text = String(value ?? "");
      if (/^[\s\u0000-\u001f]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) {
        text = "'" + text;
      }
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const csv = [
      cols.map(([, label]) => label),
      ...matches.map((row) => cols.map(([key]) => row[key])),
    ]
      .map((row) => row.map(escape).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `airport-${section}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <PageContainer className="py-6">
      <PageHeader
        title="Airport administration"
        
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => useAdminStore.getState().logout()}>Sign out</Button>
            <Button size="sm" variant="outline" onClick={() => window.open("#/", "_blank", "noopener")}>
              <ExternalLink className="h-4 w-4" /> View site
            </Button>
            <Button
              variant="outline"
              size="sm"
              loading={busy}
              onClick={() => void load()}
              icon={<RefreshCw className="h-4 w-4" />}
            >
              Refresh
            </Button>
          </div>
        }
      />
      <div className="mt-5 grid gap-5 lg:grid-cols-[210px_minmax(0,1fr)]">
        <nav
          aria-label="Administration"
          className="card flex gap-1 overflow-x-auto p-2 lg:block lg:self-start"
        >
          {sections.map(([key, label]) => (
            <button
              key={key}
              aria-current={section === key ? "page" : undefined}
              onClick={() => navigate(key)}
              className={`flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-3 text-sm focus-ring lg:mb-1 lg:w-full ${section === key ? "bg-primary text-on-primary" : "text-secondary hover:bg-surface"}`}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="min-w-0">
          {error && (
            <p
              role="alert"
              className="mb-4 rounded-lg border border-danger p-3 text-sm text-danger"
            >
              {error} Use Refresh to retry.
            </p>
          )}
          {!data ? (
            <div role="status" className="card p-8 text-sm text-secondary">
              {busy
                ? "Loading airport workspace…"
                : "No workspace data loaded."}
            </div>
          ) : section === "overview" ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  ["Flight records", data.flights.length, "flights"],
                  ["Services", data.services.length, "services"],
                  [
                    "Open reports",
                    data.reports.filter(
                      (r) => !["Resolved", "Closed"].includes(r.status),
                    ).length,
                    "reports",
                  ],
                  ["Bookings", data.bookings.length, "bookings"],
                ].map(([label, count, tab]) => (
                  <button
                    key={label}
                    onClick={() => navigate(tab)}
                    className="card p-5 text-left hover:border-primary focus-ring"
                  >
                    <span className="text-xs text-secondary">{label}</span>
                    <strong className="mt-3 block text-3xl font-bold tabular-nums">
                      {count}
                    </strong>
                  </button>
                ))}
              </div>
              <div className="admin-statistics mt-5">
                
                <FlightStatistics flights={data.flights} view="status" />
              </div>
              
              <section className="admin-publish mt-5">
                <h2 className="text-lg font-semibold">
                  Publish to the main site
                </h2>
                <p className="mt-1 mb-4 text-sm">
                  Announcements appear above the public pages. Flight and
                  service edits update the site's shared catalog.
                </p>
                <button
                  type="button"
                  className="admin-publish-button focus-ring"
                  onClick={() =>
                    edit("notices", {
                      id: "new",
                      level: "info",
                      published: false,
                    })
                  }
                >
                  Create announcement
                </button>
                <p className="mt-4 text-xs">
                  Publish an announcement to make it visible to travelers.
                </p>
              </section>
            </>
          ) : (
            <section className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-5">
                <h2 className="text-lg font-semibold">{title}</h2>
                <div className="flex flex-wrap gap-2">
                  {(section === "flights" || section === "services") && (
                    <Button
                      size="sm"
                      disabled={saving}
                      onClick={() => edit(section, newRecords[section])}
                    >
                      Add {section === "flights" ? "flight" : "service"}
                    </Button>
                  )}
                  {section === "notices" && (
                    <Button
                      size="sm"
                      onClick={() =>
                        edit("notices", {
                          id: "new",
                          level: "info",
                          published: false,
                        })
                      }
                    >
                      Add announcement
                    </Button>
                  )}
                 
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-3 p-5">
                <Input
                  id="admin-search"
                  label={`Search ${title.toLowerCase()}`}
                  type="search"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setPage(1);
                  }}
                  wrapClassName="min-w-0 flex-1"
                />
                {["flights", "bookings", "reports"].includes(section) && (
                  <Select
                    id="admin-status"
                    label="Status filter"
                    value={status}
                    onChange={(event) => {
                      setStatus(event.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">All statuses</option>
                    {[...new Set(rows.map((row) => row.status))]
                      .sort()
                      .map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                  </Select>
                )}
              </div>
              <div
                className="overflow-x-auto"
                tabIndex={0}
                role="region"
                aria-label={`${title} table`}
              >
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface text-secondary">
                    <tr>
                      {columns[section].map(([key, label]) => (
                        <th
                          scope="col"
                          key={key}
                          className="whitespace-nowrap px-4 py-3 font-medium"
                        >
                          {label}
                        </th>
                      ))}
                      <th scope="col" className="px-4 py-3">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {matches
                      .slice((currentPage - 1) * 12, currentPage * 12)
                      .map((row) => (
                        <tr
                          key={row.id}
                          className="border-t border-line hover:bg-surface"
                        >
                          {columns[section].map(([key]) => (
                            <td key={key} className="max-w-xs px-4 py-4">
                              <span className="block min-w-[65px] break-words">
                                {key === "imageUrl" && row.imageUrl ? (
                                  <a href={row.imageUrl} target="_blank" rel="noreferrer">
                                    <img src={row.imageUrl} alt={row.itemName} className="h-16 w-16 rounded-lg object-cover" />
                                  </a>
                                ) : key === "published"
                                  ? row[key]
                                    ? "Published"
                                    : "Draft"
                                  : key === "createdAt"
                                    ? new Date(row[key]).toLocaleString()
                                    : String(row[key] ?? "—")}
                              </span>
                            </td>
                          ))}
                          {(
                            <td className="px-4 py-3">
                              <div className="flex gap-2">
                                {section !== "users" && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={saving}
                                    onClick={() => edit(section, row)}
                                  >
                                    Edit
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  disabled={
                                    saving ||
                                    (section === "users" && row.id === user.sub)
                                  }
                                  title={
                                    section === "users" && row.id === user.sub
                                      ? "You cannot delete your own administrator account."
                                      : undefined
                                  }
                                  onClick={() => {
                                    setDeleting({
                                      kind: section,
                                      row,
                                      revision: data.revision,
                                    });
                                    setDeleteError("");
                                    setDeleteConfirmation("");
                                  }}
                                >
                                  Delete
                                </Button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                  </tbody>
                </table>
                {!matches.length && (
                  <p className="p-10 text-center text-sm text-secondary">
                    No matching records. Try a different search or filter.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-4 text-xs text-secondary">
                <span>
                  {matches.length} records · Page {currentPage} of {lastPage}
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={currentPage <= 1}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={currentPage >= lastPage}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
      <Modal
        open={!!editor}
        onClose={close}
        size={editor?.kind === "flights" ? "lg" : "md"}
        title={
          editor
            ? `${editor.row.id === "new" ? "Add" : "Edit"} ${editor.kind === "flights" ? "flight" : editor.kind === "services" ? "service" : sections.find(([key]) => key === editor.kind)?.[1].toLowerCase()}`
            : ""
        }
      >
        {editor && (
          <form onSubmit={save} className="space-y-5">
            <p className="text-xs text-secondary">
              {editor.row.flightNumber ||
                editor.row.reference ||
                editor.row.itemName ||
                editor.row.title ||
                "Changes appear in the shared site catalog."}
            </p>
            {editor.kind === "reports" && (
              <div className="rounded-lg bg-surface p-3 text-sm">
                {editor.row.imageUrl && <img src={editor.row.imageUrl} alt={editor.row.itemName} className="mb-3 max-h-72 w-full rounded-lg object-contain" />}
                <p>{editor.row.description}</p>
                <p className="mt-2">
                  Contact: {editor.row.contact || "Not supplied"}
                </p>
              </div>
            )}
            <div
              className={
                editor.kind === "flights"
                  ? "grid gap-4 sm:grid-cols-2"
                  : "space-y-4"
              }
            >
              {fields[editor.kind].map((field) => {
                const props = {
                  id: `admin-edit-${field.key}`,
                  name: field.key,
                  label: field.label,
                  value: editor.values[field.key],
                  disabled: saving,
                  required: !field.optional,
                  onChange: (event) =>
                    setEditor({
                      ...editor,
                      values: {
                        ...editor.values,
                        [field.key]: event.target.value,
                      },
                    }),
                };
                return field.options ? (
                  <Select key={field.key} {...props}>
                    {field.options.map((value) => (
                      <option key={value} value={value}>
                        {value || "Not specified"}
                      </option>
                    ))}
                  </Select>
                ) : field.type === "textarea" ? (
                  <Textarea
                    key={field.key}
                    {...props}
                    maxLength={field.max}
                    rows={4}
                  />
                ) : (
                  <Input
                    key={field.key}
                    {...props}
                    type={field.type || "text"}
                    min={field.type === "number" ? 0 : undefined}
                    max={field.type === "number" ? field.max : undefined}
                    step={
                      field.type === "number"
                        ? field.key === "checkedBags"
                          ? 1
                          : "0.01"
                        : undefined
                    }
                    maxLength={field.type === "number" ? undefined : field.max}
                  />
                );
              })}
            </div>
            {editor.kind === "flights" && (
              <>
                <fieldset disabled={saving}>
                  <legend className="mb-2 text-sm font-semibold">
                    Cabin classes
                  </legend>
                  <div className="flex flex-wrap gap-4">
                    {cabinClasses.map((cabin) => (
                      <label
                        key={cabin}
                        className="flex min-h-11 items-center gap-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={JSON.parse(
                            editor.values.cabinClasses,
                          ).includes(cabin)}
                          onChange={(event) => {
                            const selected = JSON.parse(
                              editor.values.cabinClasses,
                            );
                            setEditor({
                              ...editor,
                              values: {
                                ...editor.values,
                                cabinClasses: JSON.stringify(
                                  event.target.checked
                                    ? [...selected, cabin]
                                    : selected.filter(
                                        (value) => value !== cabin,
                                      ),
                                ),
                              },
                            });
                          }}
                        />
                        {cabin}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <FlightRouteEditor
                  legs={JSON.parse(editor.values.legs)}
                  disabled={saving}
                  onChange={(legs) =>
                    setEditor({
                      ...editor,
                      values: {
                        ...editor.values,
                        legs: JSON.stringify(legs),
                      },
                    })
                  }
                />
              </>
            )}
            {formError && (
              <div role="alert" className="text-sm text-danger">
                <p>{formError}</p>
                <p className="mt-1">
                  For a workspace conflict, close this form and refresh before
                  editing again.
                </p>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={close}
              >
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                Save changes
              </Button>
            </div>
          </form>
        )}
      </Modal>
      <Modal
        open={!!deleting}
        onClose={() => {
          if (!saving) {
            setDeleting(null);
          }
        }}
        title={deleting ? `Delete ${deletionLabels[deleting.kind]}?` : ""}
        size="sm"
      >
        {deleting && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void remove();
            }}
            className="space-y-4"
          >
            <p className="text-sm text-secondary">
              Permanently delete{" "}
              {deleting.kind === "bookings" ? "this booking" : <strong>
                {deleting.row.flightNumber ||
                  deleting.row.title ||
                  deleting.row.reference ||
                  deleting.row.itemName ||
                  deleting.row.email}
              </strong>}
              ? This cannot be undone.
            </p>
            {deleting.kind === "users" && (
              <>
                <p className="text-sm text-secondary">
                  This removes the account, signs it out everywhere, and
                  deletes its bookings and lost-and-found reports.
                </p>
                <Input
                  id="delete-account-confirmation"
                  label="Type the account email to confirm"
                  autoComplete="off"
                  required
                  value={deleteConfirmation}
                  disabled={saving}
                  onChange={(event) =>
                    setDeleteConfirmation(event.target.value)
                  }
                />
              </>
            )}
            {deleting.kind === "notices" && (
              <p className="text-xs text-secondary">
                Published announcements will also disappear from the public
                site.
              </p>
            )}
            {(deleting.kind === "bookings" || deleting.kind === "reports") && (
              <p className="text-xs text-secondary">
                This also removes the record from the account holder’s saved
                records.
              </p>
            )}
            {deleting.kind === "flights" && (
              <p className="text-xs text-secondary">
                Flights with bookings must be cancelled instead to preserve
                passenger records.
              </p>
            )}
            {deleteError && (
              <p role="alert" className="text-sm text-danger">
                {deleteError}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setDeleting(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                loading={saving}
                disabled={
                  deleting.kind === "users" &&
                  deleteConfirmation.trim().toLowerCase() !==
                    deleting.row.email.toLowerCase()
                }
              >
                Delete {deletionLabels[deleting.kind]}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </PageContainer>
  );
}
export { AdminPage };
export default AdminPage;
