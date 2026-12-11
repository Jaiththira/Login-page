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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1d2430]/30 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-details-title"
    >
      <section className="dashboard-dialog max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#4e86e8]">Assigned task</p>
            <h2 id="task-details-title" className="mt-1 break-words text-base font-bold text-[#252a32]">{taskTitle}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-md px-2 text-xl text-[#8e949e] hover:bg-[#f6f7fb]" aria-label="Close task details">×</button>
        </div>

        {error && <p role="alert" className="mb-4 rounded-lg bg-[#fff1f2] px-3 py-2 text-xs text-[#bd3c55]">{error}</p>}
        {loading ? (
          <p className="animate-pulse rounded-lg bg-[#f6f7fb] px-4 py-8 text-center text-xs text-[#8e949e]">Loading task details…</p>
        ) : (
          <div className="space-y-5">
            <section>
              <h3 className="mb-2 text-xs font-bold text-[#343a45]">Checklist</h3>
              <div className="space-y-1.5">
                {details.checklist.map((item) => (
                  <label key={item.id} className="flex items-center gap-2 rounded-lg bg-[#f8f9fc] px-3 py-2 text-xs text-[#4b525e]">
                    <input type="checkbox" checked={item.done} onChange={() => void toggleChecklistItem(item)} disabled={saving} className="accent-[#4e86e8]" />
                    <span className={item.done ? "text-[#9da2aa] line-through" : ""}>{item.title}</span>
                  </label>
                ))}
                {details.checklist.length === 0 && <p className="text-[11px] text-[#9da2aa]">No checklist items yet.</p>}
              </div>
              <form onSubmit={(event) => void addChecklistItem(event)} className="mt-2 flex gap-2">
                <input value={newItem} onChange={(event) => setNewItem(event.target.value)} maxLength={160} placeholder="Add a step…" className="min-w-0 flex-1 rounded-lg border border-[#e9ecf1] px-3 py-2 text-xs outline-none focus:border-[#9dbcf2]" />
                <button disabled={saving || !newItem.trim()} className="rounded-lg bg-[#edf3ff] px-3 py-2 text-xs font-semibold text-[#4e86e8] disabled:opacity-50">Add</button>
              </form>
            </section>

            <section>
              <h3 className="mb-2 text-xs font-bold text-[#343a45]">Private notes</h3>
              <textarea value={details.note} onChange={(event) => setDetails((current) => ({ ...current, note: event.target.value }))} maxLength={5000} rows={4} placeholder="Keep personal notes for this task…" className="w-full resize-y rounded-lg border border-[#e9ecf1] p-3 text-xs outline-none focus:border-[#9dbcf2]" />
              <div className="mt-1 flex items-center justify-between">
                <span className="text-[10px] text-[#a1a6af]">{details.note.length}/5000</span>
                <button type="button" disabled={saving} onClick={() => void saveNote()} className="rounded-lg bg-[#4e86e8] px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50">Save note</button>
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-xs font-bold text-[#343a45]">Private comments</h3>
              <form onSubmit={(event) => void submitComment(event)} className="flex gap-2">
                <input value={newComment} onChange={(event) => setNewComment(event.target.value)} maxLength={1000} placeholder="Add a private comment…" className="min-w-0 flex-1 rounded-lg border border-[#e9ecf1] px-3 py-2 text-xs outline-none focus:border-[#9dbcf2]" />
                <button disabled={saving || !newComment.trim()} className="rounded-lg bg-[#edf3ff] px-3 py-2 text-xs font-semibold text-[#4e86e8] disabled:opacity-50">Post</button>
              </form>
              <ul className="mt-3 space-y-2">
                {details.comments.map((comment) => (
                  <li key={comment.id} className="rounded-lg bg-[#f8f9fc] px-3 py-2">
                    <p className="whitespace-pre-wrap text-xs text-[#4b525e]">{comment.text}</p>
                    <time className="mt-1 block text-[9px] text-[#9da2aa]">{new Date(comment.createdAt).toLocaleString()}</time>
                  </li>
                ))}
                {details.comments.length === 0 && <li className="text-[11px] text-[#9da2aa]">No private comments yet.</li>}
              </ul>
            </section>

            <section>
              <h3 className="mb-2 text-xs font-bold text-[#343a45]">Attachments</h3>
              <form onSubmit={(event) => void uploadAttachment(event)} className="flex flex-wrap items-center gap-2">
                <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,application/pdf,image/png,image/jpeg,image/webp,text/plain" onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)} className="min-w-0 flex-1 text-[10px] text-[#777d88]" />
                <button disabled={saving || !selectedFile} className="rounded-lg bg-[#edf3ff] px-3 py-2 text-xs font-semibold text-[#4e86e8] disabled:opacity-50">Upload</button>
              </form>
              <ul className="mt-3 space-y-1.5">
                {attachments.map((file) => (
                  <li key={file.id} className="flex items-center justify-between gap-3 rounded-lg bg-[#f8f9fc] px-3 py-2">
                    <div className="min-w-0">
                      <a href={`${baseUrl}/attachments/${encodeURIComponent(file.id)}`} className="block truncate text-xs font-medium text-[#4e86e8] hover:underline">{file.name}</a>
                      <span className="text-[9px] text-[#9da2aa]">{formatBytes(file.size)}</span>
                    </div>
                    <button type="button" onClick={() => void deleteAttachment(file.id)} className="shrink-0 text-[10px] font-medium text-[#bd5366] hover:underline">Remove</button>
                  </li>
                ))}
                {attachments.length === 0 && <li className="text-[11px] text-[#9da2aa]">No attachments yet.</li>}
              </ul>
            </section>
          </div>
        )}
      </section>
    </div>
  );
}
