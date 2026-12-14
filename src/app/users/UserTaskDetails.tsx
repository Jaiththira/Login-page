"use client";

import { useEffect, useState, type FormEvent } from "react";

type ChecklistItem = { id: string; title: string; done: boolean };
type PrivateComment = { id: string; text: string; createdAt: string };
type Attachment = {
  id: string;
  name: string;
  contentType: string;
  size: number;
  uploadedAt?: string;
};
type TaskDetails = {
  checklist: ChecklistItem[];
  note: string;
  comments: PrivateComment[];
};

function formatBytes(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export default function UserTaskDetails({
  taskId,
  taskTitle,
  onClose,
}: {
  taskId: string;
  taskTitle: string;
  onClose: () => void;
}) {
  const [details, setDetails] = useState<TaskDetails>({
    checklist: [],
    note: "",
    comments: [],
  });
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [newItem, setNewItem] = useState("");
  const [newComment, setNewComment] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const baseUrl = `/api/user/tasks/${encodeURIComponent(taskId)}`;

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [detailsResponse, attachmentsResponse] = await Promise.all([
          fetch(`${baseUrl}/details`),
          fetch(`${baseUrl}/attachments`),
        ]);
        if (!detailsResponse.ok || !attachmentsResponse.ok) {
          throw new Error("Unable to load this task’s details.");
        }
        const [loadedDetails, loadedAttachments] = await Promise.all([
          detailsResponse.json() as Promise<TaskDetails>,
          attachmentsResponse.json() as Promise<{ attachments: Attachment[] }>,
        ]);
        if (active) {
          setDetails(loadedDetails);
          setAttachments(loadedAttachments.attachments);
        }
      } catch {
        if (active) setError("Unable to load this task’s details. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [baseUrl]);

  async function saveDetail(payload: Record<string, unknown>) {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`${baseUrl}/details`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save task details.");
      setDetails(result as TaskDetails);
      return true;
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save task details.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function addChecklistItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = newItem.trim();
    if (!title) return;
    const added = await saveDetail({
      checklist: [
        ...details.checklist,
        { id: crypto.randomUUID(), title, done: false },
      ],
    });
    if (added) setNewItem("");
  }

  async function toggleChecklistItem(item: ChecklistItem) {
    const checklist = details.checklist.map((entry) =>
      entry.id === item.id ? { ...entry, done: !entry.done } : entry,
    );
    await saveDetail({ checklist });
  }

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = newComment.trim();
    if (!text) return;
    if (await saveDetail({ comment: text })) setNewComment("");
  }

  async function saveNote() {
    await saveDetail({ note: details.note });
  }

  async function uploadAttachment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFile) return;
    const form = event.currentTarget;
    setSaving(true);
    setError("");
    try {
      const formData = new FormData();
      formData.set("file", selectedFile);
      const response = await fetch(`${baseUrl}/attachments`, {
        method: "POST",
        body: formData,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not upload the attachment.");
      setAttachments((current) => [result.attachment as Attachment, ...current]);
      setSelectedFile(null);
      form.reset();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Could not upload the attachment.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteAttachment(attachmentId: string) {
    setError("");
    try {
      const response = await fetch(`${baseUrl}/attachments/${encodeURIComponent(attachmentId)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Could not delete the attachment.");
      }
      setAttachments((current) => current.filter((file) => file.id !== attachmentId));
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete the attachment.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f0622]/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-details-title"
    >
      <section className="dashboard-dialog max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card-solid)] p-5 text-[var(--text-primary)] shadow-2xl sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--accent)]">Assigned task</p>
            <h2 id="task-details-title" className="mt-1 break-words text-base font-bold text-[var(--text-heading)]">{taskTitle}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-md px-2 text-xl text-[var(--text-muted)] hover:bg-[var(--bg-hover)]" aria-label="Close task details">×</button>
        </div>

        {error && <p role="alert" className="mb-4 rounded-lg bg-[var(--badge-danger-bg)] px-3 py-2 text-xs text-[var(--badge-danger-text)]">{error}</p>}
        {loading ? (
          <p className="animate-pulse rounded-lg bg-[var(--bg-subtle)] px-4 py-8 text-center text-xs text-[var(--text-muted)]">Loading task details…</p>
        ) : (
          <div className="space-y-5">
            <section>
              <h3 className="mb-2 text-xs font-bold text-[var(--text-heading)]">Checklist</h3>
              <div className="space-y-1.5">
                {details.checklist.map((item) => (
                  <label key={item.id} className="flex items-center gap-2 rounded-lg border border-[var(--border-divider)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                    <input type="checkbox" checked={item.done} onChange={() => void toggleChecklistItem(item)} disabled={saving} className="accent-[var(--accent-solid)]" />
                    <span className={item.done ? "text-[var(--text-faint)] line-through" : ""}>{item.title}</span>
                  </label>
                ))}
                {details.checklist.length === 0 && <p className="text-[11px] text-[var(--text-faint)]">No checklist items yet.</p>}
              </div>
              <form onSubmit={(event) => void addChecklistItem(event)} className="mt-2 flex gap-2">
                <input value={newItem} onChange={(event) => setNewItem(event.target.value)} maxLength={160} placeholder="Add a step…" className="min-w-0 flex-1 rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)] focus:border-[var(--accent)]" />
                <button disabled={saving || !newItem.trim()} className="rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--accent-strong)] transition hover:bg-[var(--accent-soft-hover)] disabled:opacity-50">Add</button>
              </form>
            </section>

            <section>
              <h3 className="mb-2 text-xs font-bold text-[var(--text-heading)]">Private notes</h3>
              <textarea value={details.note} onChange={(event) => setDetails((current) => ({ ...current, note: event.target.value }))} maxLength={5000} rows={4} placeholder="Keep personal notes for this task…" className="w-full resize-y rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] p-3 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)] focus:border-[var(--accent)]" />
              <div className="mt-1 flex items-center justify-between">
                <span className="text-[10px] text-[var(--text-faint)]">{details.note.length}/5000</span>
                <button type="button" disabled={saving} onClick={() => void saveNote()} className="rounded-lg bg-[var(--accent-solid)] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[var(--accent-solid-hover)] disabled:opacity-50">Save note</button>
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-xs font-bold text-[var(--text-heading)]">Private comments</h3>
              <form onSubmit={(event) => void submitComment(event)} className="flex gap-2">
                <input value={newComment} onChange={(event) => setNewComment(event.target.value)} maxLength={1000} placeholder="Add a private comment…" className="min-w-0 flex-1 rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)] focus:border-[var(--accent)]" />
                <button disabled={saving || !newComment.trim()} className="rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--accent-strong)] transition hover:bg-[var(--accent-soft-hover)] disabled:opacity-50">Post</button>
              </form>
              <ul className="mt-3 space-y-2">
                {details.comments.map((comment) => (
                  <li key={comment.id} className="rounded-lg border border-[var(--border-divider)] bg-[var(--bg-subtle)] px-3 py-2">
                    <p className="whitespace-pre-wrap text-xs text-[var(--text-secondary)]">{comment.text}</p>
                    <time className="mt-1 block text-[9px] text-[var(--text-faint)]">{new Date(comment.createdAt).toLocaleString()}</time>
                  </li>
                ))}
                {details.comments.length === 0 && <li className="text-[11px] text-[var(--text-faint)]">No private comments yet.</li>}
              </ul>
            </section>

            <section>
              <h3 className="mb-2 text-xs font-bold text-[var(--text-heading)]">Attachments</h3>
              <form onSubmit={(event) => void uploadAttachment(event)} className="flex flex-wrap items-center gap-2">
                <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,application/pdf,image/png,image/jpeg,image/webp,text/plain" onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)} className="min-w-0 flex-1 text-[10px] text-[var(--text-body)]" />
                <button disabled={saving || !selectedFile} className="rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--accent-strong)] transition hover:bg-[var(--accent-soft-hover)] disabled:opacity-50">Upload</button>
              </form>
              <ul className="mt-3 space-y-1.5">
                {attachments.map((file) => (
                  <li key={file.id} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-divider)] bg-[var(--bg-subtle)] px-3 py-2">
                    <div className="min-w-0">
                      <a href={`${baseUrl}/attachments/${encodeURIComponent(file.id)}`} className="block truncate text-xs font-medium text-[var(--accent)] hover:underline">{file.name}</a>
                      <span className="text-[9px] text-[var(--text-faint)]">{formatBytes(file.size)}</span>
                    </div>
                    <button type="button" onClick={() => void deleteAttachment(file.id)} className="shrink-0 text-[10px] font-medium text-[var(--badge-danger-text)] hover:underline">Remove</button>
                  </li>
                ))}
                {attachments.length === 0 && <li className="text-[11px] text-[var(--text-faint)]">No attachments yet.</li>}
              </ul>
            </section>
          </div>
        )}
      </section>
    </div>
  );
}
