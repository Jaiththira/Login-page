"use client";

import { useEffect, useState } from "react";

type Preferences = {
  timeZone: string;
  remindersEnabled: boolean;
  reminderDays: number;
};

const defaults: Preferences = {
  timeZone: "UTC",
  remindersEnabled: true,
  reminderDays: 2,
};

export default function UserPreferences() {
  const [preferences, setPreferences] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/user/preferences")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load preferences.");
        if (active) setPreferences(result as Preferences);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load preferences.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function savePreferences() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/user/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preferences),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save preferences.");
      setPreferences(result as Preferences);
      setMessage("Your preferences have been saved.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save preferences.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="dashboard-card max-w-2xl rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 shadow-[0_2px_8px_rgba(40,48,62,0.02)] sm:p-6">
      {loading ? (
        <p className="animate-pulse rounded-lg bg-[var(--bg-subtle)] px-4 py-8 text-center text-xs text-[var(--text-muted)]">Loading preferences…</p>
      ) : (
        <div className="space-y-6">
          <label className="block">
            <span className="text-xs font-semibold text-[var(--text-heading)]">Time zone</span>
            <p className="mb-2 mt-1 text-[11px] text-[var(--text-muted)]">Used to interpret task due dates and reminder timing.</p>
            <input
              value={preferences.timeZone}
              onChange={(event) => setPreferences((current) => ({ ...current, timeZone: event.target.value }))}
              maxLength={100}
              placeholder="e.g. Asia/Colombo"
              className="h-10 w-full rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)] focus:border-[var(--accent)]"
            />
          </label>

          <div className="rounded-lg border border-[var(--border-divider)] bg-[var(--bg-subtle)] p-4">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={preferences.remindersEnabled}
                onChange={(event) => setPreferences((current) => ({ ...current, remindersEnabled: event.target.checked }))}
                className="mt-0.5 accent-[var(--accent-solid)]"
              />
              <span>
                <span className="block text-xs font-semibold text-[var(--text-heading)]">Show due-date reminders</span>
                <span className="mt-1 block text-[11px] text-[var(--text-muted)]">Display overdue and upcoming assigned tasks on your task page.</span>
              </span>
            </label>
            {preferences.remindersEnabled && (
              <label className="mt-4 flex items-center justify-between gap-3 pl-6">
                <span className="text-[11px] text-[var(--text-body)]">Remind me before tasks are due</span>
                <select
                  value={preferences.reminderDays}
                  onChange={(event) => setPreferences((current) => ({ ...current, reminderDays: Number(event.target.value) }))}
                  className="h-9 rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                >
                  {[0, 1, 2, 3, 5, 7].map((days) => (
                    <option key={days} value={days}>{days === 0 ? "Due today" : `${days} day${days === 1 ? "" : "s"} before`}</option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {error && <p role="alert" className="rounded-lg bg-[var(--badge-danger-bg)] px-3 py-2 text-xs text-[var(--badge-danger-text)]">{error}</p>}
          {message && <p role="status" className="rounded-lg bg-[var(--badge-success-bg)] px-3 py-2 text-xs text-[var(--badge-success-text)]">{message}</p>}
          <button type="button" onClick={() => void savePreferences()} disabled={saving} className="rounded-lg bg-[var(--accent-solid)] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[var(--accent-solid-hover)] disabled:opacity-50">
            {saving ? "Saving…" : "Save preferences"}
          </button>
        </div>
      )}
    </section>
  );
}
