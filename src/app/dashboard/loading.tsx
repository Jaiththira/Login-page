export default function DashboardLoading() {
  return (
    <main
      className="dashboard-shell flex min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]"
      aria-busy="true"
    >
      <aside
        aria-hidden="true"
        className="hidden w-[220px] shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-card-solid)] p-5 lg:block"
      >
        <div className="dashboard-skeleton mb-9 h-9 w-28 rounded-lg bg-[var(--bg-muted)]" />
        <div className="space-y-3">
          <div className="dashboard-skeleton h-9 rounded-lg bg-[var(--accent-soft)]" />
          <div className="dashboard-skeleton h-9 rounded-lg bg-[var(--bg-subtle)]" />
          <div className="dashboard-skeleton h-9 rounded-lg bg-[var(--bg-subtle)]" />
        </div>
      </aside>

      <section
        role="status"
        aria-label="Loading dashboard"
        className="min-w-0 flex-1"
      >
        <div className="flex h-[68px] items-center border-b border-[var(--border-card)] bg-[var(--bg-header)] px-5 pl-16 lg:px-7 lg:pl-7">
          <div className="dashboard-skeleton h-5 w-28 rounded bg-[var(--bg-muted)]" />
        </div>
        <div aria-hidden="true" className="dashboard-content space-y-5 p-4 sm:p-6 lg:p-7">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="dashboard-skeleton h-36 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]"
              />
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <div
                key={item}
                className="dashboard-skeleton h-28 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]"
              />
            ))}
          </div>
          <div className="dashboard-skeleton h-56 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]" />
        </div>
      </section>
    </main>
  );
}
