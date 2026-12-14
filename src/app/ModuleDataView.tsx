"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

export type SeededModuleKey =
  | "leads"
  | "companies"
  | "reports"
  | "analytics"
  | "notes"
  | "integrations"
  | "inbox";

export type ModuleRecord = {
  id: string;
  title: string;
  subtitle: string;
  filterKey: string;
  filterLabel: string;
  badgeStyle: string;
  primaryStat: string;
  secondaryStat: string;
  metaLeft: string;
  metaRight: string;
};

type ModuleConfig = {
  heading: string;
  subheading: string;
  filters: Array<{ key: string; label: string }>;
  stats: Array<{ label: string; value: string; color: string }>;
};

const MODULE_CONFIGS: Record<
  SeededModuleKey,
  (records: ModuleRecord[]) => ModuleConfig
> = {
  leads: (records) => ({
    heading: "Leads",
    subheading: "Track prospective customers, pipeline value, and outreach status.",
    filters: [
      { key: "all", label: "All Leads" },
      { key: "new", label: "New" },
      { key: "contacted", label: "Contacted" },
      { key: "qualified", label: "Qualified" },
      { key: "won", label: "Won" },
    ],
    stats: [
      { label: "Total Leads", value: String(records.length), color: "text-[var(--accent)]" },
      {
        label: "Qualified",
        value: String(records.filter((r) => r.filterKey === "qualified").length),
        color: "text-[var(--badge-warn-text)]",
      },
      {
        label: "Won Deals",
        value: String(records.filter((r) => r.filterKey === "won").length),
        color: "text-[var(--badge-success-text)]",
      },
      {
        label: "New Inbound",
        value: String(records.filter((r) => r.filterKey === "new").length),
        color: "text-[var(--badge-danger-text)]",
      },
    ],
  }),
  companies: (records) => ({
    heading: "Companies",
    subheading: "Organize company accounts, tiers, and key contacts.",
    filters: [
      { key: "all", label: "All Companies" },
      { key: "enterprise", label: "Enterprise" },
      { key: "growth", label: "Growth" },
      { key: "startup", label: "Startup" },
      { key: "partner", label: "Partner" },
    ],
    stats: [
      { label: "Total Accounts", value: String(records.length), color: "text-[var(--accent)]" },
      {
        label: "Enterprise",
        value: String(records.filter((r) => r.filterKey === "enterprise").length),
        color: "text-[var(--badge-violet-text)]",
      },
      {
        label: "Growth",
        value: String(records.filter((r) => r.filterKey === "growth").length),
        color: "text-[var(--badge-success-text)]",
      },
      {
        label: "Startup & Partner",
        value: String(
          records.filter((r) => r.filterKey === "startup" || r.filterKey === "partner").length,
        ),
        color: "text-[var(--badge-warn-text)]",
      },
    ],
  }),
  reports: (records) => ({
    heading: "Reports",
    subheading: "Review team work summaries, velocity, and audit reports.",
    filters: [
      { key: "all", label: "All Reports" },
      { key: "sprint", label: "Sprint" },
      { key: "performance", label: "Performance" },
      { key: "security", label: "Security" },
      { key: "finance", label: "Finance" },
    ],
    stats: [
      { label: "Published Reports", value: String(records.length), color: "text-[var(--accent)]" },
      {
        label: "Sprint Reports",
        value: String(records.filter((r) => r.filterKey === "sprint").length),
        color: "text-[var(--badge-info-text)]",
      },
      {
        label: "Performance",
        value: String(records.filter((r) => r.filterKey === "performance").length),
        color: "text-[var(--badge-success-text)]",
      },
      {
        label: "Security & Finance",
        value: String(
          records.filter((r) => r.filterKey === "security" || r.filterKey === "finance").length,
        ),
        color: "text-[var(--badge-violet-text)]",
      },
    ],
  }),
  analytics: (records) => ({
    heading: "Analytics",
    subheading: "Explore workspace performance insights, trends, and KPI targets.",
    filters: [
      { key: "all", label: "All Metrics" },
      { key: "velocity", label: "Velocity" },
      { key: "productivity", label: "Productivity" },
      { key: "quality", label: "Quality" },
      { key: "engagement", label: "Engagement" },
    ],
    stats: [
      { label: "Tracked KPIs", value: String(records.length), color: "text-[var(--accent)]" },
      {
        label: "Velocity",
        value: String(records.filter((r) => r.filterKey === "velocity").length),
        color: "text-[var(--badge-info-text)]",
      },
      {
        label: "Quality",
        value: String(records.filter((r) => r.filterKey === "quality").length),
        color: "text-[var(--badge-success-text)]",
      },
      {
        label: "Productivity & Engagement",
        value: String(
          records.filter(
            (r) => r.filterKey === "productivity" || r.filterKey === "engagement",
          ).length,
        ),
        color: "text-[var(--badge-warn-text)]",
      },
    ],
  }),
  notes: (records) => ({
    heading: "Notes",
    subheading: "Keep shared team notes, meeting recaps, and engineering docs.",
    filters: [
      { key: "all", label: "All Notes" },
      { key: "meeting", label: "Meeting" },
      { key: "design", label: "Design" },
      { key: "engineering", label: "Engineering" },
      { key: "process", label: "Process" },
    ],
    stats: [
      { label: "Total Notes", value: String(records.length), color: "text-[var(--accent)]" },
      {
        label: "Meeting Notes",
        value: String(records.filter((r) => r.filterKey === "meeting").length),
        color: "text-[var(--badge-success-text)]",
      },
      {
        label: "Engineering & Design",
        value: String(
          records.filter(
            (r) => r.filterKey === "engineering" || r.filterKey === "design",
          ).length,
        ),
        color: "text-[var(--badge-violet-text)]",
      },
      {
        label: "Process Docs",
        value: String(records.filter((r) => r.filterKey === "process").length),
        color: "text-[var(--badge-warn-text)]",
      },
    ],
  }),
  integrations: (records) => ({
    heading: "Integrations",
    subheading: "Connect external services, databases, and notification webhooks.",
    filters: [
      { key: "all", label: "All Integrations" },
      { key: "connected", label: "Connected" },
      { key: "storage", label: "Storage" },
      { key: "webhook", label: "Webhook" },
      { key: "available", label: "Available" },
    ],
    stats: [
      { label: "Total Integrations", value: String(records.length), color: "text-[var(--accent)]" },
      {
        label: "Connected",
        value: String(
          records.filter(
            (r) => r.filterKey === "connected" || r.filterKey === "storage",
          ).length,
        ),
        color: "text-[var(--badge-success-text)]",
      },
      {
        label: "Webhooks",
        value: String(records.filter((r) => r.filterKey === "webhook").length),
        color: "text-[var(--badge-violet-text)]",
      },
      {
        label: "Available",
        value: String(records.filter((r) => r.filterKey === "available").length),
        color: "text-[var(--badge-warn-text)]",
      },
    ],
  }),
  inbox: (records) => ({
    heading: "Inbox",
    subheading: "Stay updated on task activity, mentions, and deadline alerts.",
    filters: [
      { key: "all", label: "All Messages" },
      { key: "unread", label: "Unread" },
      { key: "mention", label: "Mentions" },
      { key: "alert", label: "Alerts" },
      { key: "update", label: "Updates" },
    ],
    stats: [
      { label: "Total Messages", value: String(records.length), color: "text-[var(--accent)]" },
      {
        label: "Unread",
        value: String(records.filter((r) => r.filterKey === "unread").length),
        color: "text-[var(--badge-danger-text)]",
      },
      {
        label: "Mentions",
        value: String(records.filter((r) => r.filterKey === "mention").length),
        color: "text-[var(--accent)]",
      },
      {
        label: "Alerts & Updates",
        value: String(
          records.filter(
            (r) => r.filterKey === "alert" || r.filterKey === "update",
          ).length,
        ),
        color: "text-[var(--badge-warn-text)]",
      },
    ],
  }),
};

export default function ModuleDataView({
  moduleKey,
  records,
}: {
  moduleKey: SeededModuleKey;
  records: ModuleRecord[];
}) {
  const [activeFilter, setActiveFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  const config = useMemo(
    () => MODULE_CONFIGS[moduleKey](records),
    [moduleKey, records],
  );

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return records.filter((item) => {
      const matchesFilter =
        activeFilter === "all" || item.filterKey === activeFilter;
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.filterLabel.toLowerCase().includes(q) ||
        item.metaLeft.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [records, activeFilter, searchTerm]);

  return (
    <section className="dashboard-content p-4 sm:p-6 lg:p-7">
      {/* Heading */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[var(--text-heading)] sm:text-2xl">
            {config.heading}
          </h2>
          <p className="mt-1 text-xs text-[var(--text-body)] sm:text-sm">
            {config.subheading}
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex h-9 items-center rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
        >
          ← Back to Dashboard
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {config.stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4"
          >
            <p className="text-xs text-[var(--text-muted)]">{stat.label}</p>
            <p className={`mt-1.5 text-2xl font-bold ${stat.color}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Responsive Filter Buttons + Search */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label={`Filter ${config.heading}`}
        >
          {config.filters.map((f) => {
            const count =
              f.key === "all"
                ? records.length
                : records.filter((r) => r.filterKey === f.key).length;
            const active = activeFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setActiveFilter(f.key)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "theme-gradient-button text-white shadow-xs"
                    : "border border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                <span>{f.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-[var(--bg-subtle)] text-[var(--text-body)]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <label className="flex h-9 w-full items-center gap-2 rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-3 sm:w-64">
          <span className="text-[var(--text-faint)]">⌕</span>
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={`Search ${config.heading.toLowerCase()}...`}
            className="w-full bg-transparent text-xs text-[var(--text-primary)] outline-none"
          />
        </label>
      </div>

      {/* Responsive Records Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-card)] bg-[var(--bg-card)] px-6 py-12 text-center text-sm text-[var(--text-muted)]">
          No {config.heading.toLowerCase()} records match this filter.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="dashboard-card flex flex-col justify-between rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4 transition hover:border-[var(--accent-border)] hover:shadow-sm"
            >
              <div>
                <div className="mb-2.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-[var(--text-heading)]">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-[var(--text-body)]">
                      {item.subtitle}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${item.badgeStyle}`}
                  >
                    {item.filterLabel}
                  </span>
                </div>

                <div className="mt-3 flex items-baseline justify-between rounded-lg bg-[var(--bg-subtle)] px-3 py-2">
                  <span className="text-sm font-bold text-[var(--text-heading)]">
                    {item.primaryStat}
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--accent)]">
                    {item.secondaryStat}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[var(--border-divider)] pt-2.5 text-[11px] text-[var(--text-muted)]">
                <span className="truncate">{item.metaLeft}</span>
                <span className="shrink-0">{item.metaRight}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
