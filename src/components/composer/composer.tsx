"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  ImagePlus,
  X,
  CalendarClock,
  CalendarDays,
  Repeat,
  Send,
  Sparkles,
  AlertTriangle,
  Check,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PlatformIcon } from "@/components/ui/platform-icon";
import { getPlatform, validateForPlatform, type PlatformId } from "@/lib/platforms";
import { PostPreview } from "@/components/composer/post-preview";
import { cn } from "@/lib/utils";

interface AccountLite {
  id: string;
  platform: string;
  displayName: string;
  status: string;
}

const TONES = ["Professional", "Casual", "Bold", "Friendly", "Inspirational"];

// 0 = Sunday … 6 = Saturday (matches Date.getDay()).
const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const PRESETS: { label: string; days: number[] }[] = [
  { label: "Every day", days: [0, 1, 2, 3, 4, 5, 6] },
  { label: "Weekdays", days: [1, 2, 3, 4, 5] },
  { label: "Weekends", days: [0, 6] },
];

/** Expand day-of-week + time + week count into concrete future Date slots. */
function computeSlots(days: number[], time: string, weeks: number): Date[] {
  if (days.length === 0 || !time) return [];
  const [h, m] = time.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return [];
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const out: Date[] = [];
  for (let d = 0; d < weeks * 7; d++) {
    const day = new Date(start);
    day.setDate(start.getDate() + d);
    if (!days.includes(day.getDay())) continue;
    const slot = new Date(day);
    slot.setHours(h, m, 0, 0);
    if (slot.getTime() <= now.getTime()) continue; // skip slots already past
    out.push(slot);
  }
  return out;
}

export function Composer({ accounts }: { accounts: AccountLite[] }) {
  const router = useRouter();
  const [content, setContent] = useState("");
  const [media, setMedia] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>(
    accounts.filter((a) => a.status === "connected").map((a) => a.id),
  );
  const [scheduleAt, setScheduleAt] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiTopic, setAiTopic] = useState("");
  const [aiTone, setAiTone] = useState("Professional");
  const [aiLoading, setAiLoading] = useState(false);

  // Schedule mode: a single post or a recurring weekly batch.
  const [scheduleMode, setScheduleMode] = useState<"once" | "batch">("once");
  const [batchDays, setBatchDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [batchTime, setBatchTime] = useState("09:00");
  const [batchWeeks, setBatchWeeks] = useState(1);
  // How each slot is filled: repeat the composed post, or AI-generate a series.
  const [batchContentMode, setBatchContentMode] = useState<"repeat" | "ai">(
    "ai",
  );
  const [batchTopic, setBatchTopic] = useState("");
  const [batchTone, setBatchTone] = useState("Professional");

  const selectedAccounts = accounts.filter((a) => selected.includes(a.id));
  const selectedPlatforms = useMemo(
    () => [...new Set(selectedAccounts.map((a) => a.platform as PlatformId))],
    [selectedAccounts],
  );

  // Per-platform validation against char limits / media requirements.
  const warnings = useMemo(
    () =>
      selectedPlatforms
        .map((p) => validateForPlatform(p, content, media.length))
        .filter((w): w is string => w !== null),
    [selectedPlatforms, content, media.length],
  );

  const minLimit = selectedPlatforms.length
    ? Math.min(...selectedPlatforms.map((p) => getPlatform(p)!.charLimit))
    : 3000;

  const slots = useMemo(
    () => computeSlots(batchDays, batchTime, batchWeeks),
    [batchDays, batchTime, batchWeeks],
  );

  function toggleAccount(id: string) {
    setSelected((cur) =>
      cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id],
    );
  }

  function toggleDay(d: number) {
    setBatchDays((cur) =>
      cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort(),
    );
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const body = new FormData();
        body.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Upload failed");
        setMedia((m) => [...m, data.url]);
      }
    } catch (e) {
      alert(`Upload failed: ${e instanceof Error ? e.message : e}`);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function generateDraft() {
    if (!aiTopic.trim()) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: aiTopic,
          tone: aiTone,
          platforms: selectedPlatforms,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Generation failed");
      setContent(data.content);
      setAiOpen(false);
    } catch (e) {
      alert(e instanceof Error ? e.message : String(e));
    } finally {
      setAiLoading(false);
    }
  }

  async function submit(asDraft: boolean) {
    setSubmitting(true);
    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          mediaUrls: media,
          accountIds: selected,
          scheduledAt: asDraft ? null : scheduleAt || null,
          status: asDraft ? "draft" : "scheduled",
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      setDone(true);
      setTimeout(() => router.push("/calendar"), 700);
    } catch (e) {
      alert(`Could not save post: ${e instanceof Error ? e.message : e}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function submitBatch() {
    if (slots.length === 0) {
      alert("No upcoming time slots — pick at least one day and a future time.");
      return;
    }
    setSubmitting(true);
    try {
      // Fill every slot's content.
      let contents: string[];
      if (batchContentMode === "ai") {
        const res = await fetch("/api/ai/series", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic: batchTopic,
            tone: batchTone,
            count: slots.length,
            platforms: selectedPlatforms,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Generation failed");
        contents = data.contents as string[];
        if (!contents?.length) throw new Error("No posts were generated.");
      } else {
        contents = [content];
      }

      // Cycle through generated content if there are more slots than posts
      // (the AI series is capped) so every slot still gets text.
      const payload = slots.map((slot, i) => ({
        content: contents[i % contents.length],
        scheduledAt: slot.toISOString(),
      }));

      const res = await fetch("/api/posts/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slots: payload,
          mediaUrls: media,
          accountIds: selected,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not schedule batch.");
      setDone(true);
      setTimeout(() => router.push("/calendar"), 700);
    } catch (e) {
      alert(`Batch scheduling failed: ${e instanceof Error ? e.message : e}`);
    } finally {
      setSubmitting(false);
    }
  }

  const canPublish =
    content.trim().length > 0 && selected.length > 0 && warnings.length === 0;

  const canBatch =
    selected.length > 0 &&
    slots.length > 0 &&
    (batchContentMode === "ai"
      ? batchTopic.trim().length > 0
      : content.trim().length > 0 && warnings.length === 0);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
      {/* Editor */}
      <div className="space-y-6 xl:col-span-3">
        <Card>
          <CardHeader>
            <CardTitle>Content</CardTitle>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-md bg-primary-soft px-2.5 py-1 text-xs font-medium text-primary hover:bg-indigo-100"
              onClick={() => setAiOpen((o) => !o)}
            >
              <Sparkles size={13} /> AI draft
            </button>
          </CardHeader>
          <CardContent className="space-y-4">
            {aiOpen && (
              <div className="space-y-3 rounded-lg border border-primary/20 bg-primary-soft/50 p-3">
                <div className="flex items-center gap-2 text-sm font-medium text-primary">
                  <Sparkles size={15} /> Draft with AI
                </div>
                <input
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") generateDraft();
                  }}
                  placeholder="What's this post about? e.g. our new onboarding flow"
                  className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary/50"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={aiTone}
                    onChange={(e) => setAiTone(e.target.value)}
                    className="h-9 rounded-lg border border-border bg-surface px-2 text-sm outline-none focus:border-primary/50"
                  >
                    {TONES.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                  <Button
                    size="sm"
                    onClick={generateDraft}
                    disabled={aiLoading || !aiTopic.trim()}
                  >
                    {aiLoading ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Sparkles size={14} />
                    )}
                    {aiLoading ? "Generating…" : "Generate"}
                  </Button>
                </div>
                <p className="text-xs text-primary/70">
                  Generates a structured post — hook, key points and a closing
                  line — not a flat paragraph.
                </p>
              </div>
            )}
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="What do you want to share?"
              rows={10}
              className="w-full resize-none rounded-lg border border-border bg-surface p-4 text-[0.95rem] leading-relaxed outline-none placeholder:text-subtle focus:border-primary/50"
            />

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-2 rounded-lg border border-dashed border-border-strong px-3 py-1.5 text-sm text-muted hover:border-primary/50 hover:text-primary disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <ImagePlus size={16} />
                )}
                {uploading ? "Uploading…" : "Add media"}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                multiple
                hidden
                onChange={(e) => handleFiles(e.target.files)}
              />
              <span
                className={cn(
                  "text-xs font-medium",
                  content.length > minLimit ? "text-danger" : "text-muted",
                )}
              >
                {content.length} / {minLimit}
              </span>
            </div>

            {media.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {media.map((url, i) => (
                  <div
                    key={i}
                    className="group relative h-20 w-20 overflow-hidden rounded-lg border border-border bg-surface-muted"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                    <button
                      onClick={() =>
                        setMedia((m) => m.filter((_, idx) => idx !== i))
                      }
                      className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Publish to</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {accounts.map((a) => {
              const meta = getPlatform(a.platform);
              const active = selected.includes(a.id);
              const disabled = a.status !== "connected";
              return (
                <button
                  key={a.id}
                  disabled={disabled}
                  onClick={() => toggleAccount(a.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors",
                    active
                      ? "border-primary/40 bg-primary-soft"
                      : "border-border hover:bg-surface-muted",
                    disabled && "cursor-not-allowed opacity-50",
                  )}
                >
                  <PlatformIcon platform={a.platform} size={32} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {a.displayName}
                    </p>
                    <p className="text-xs text-muted">{meta?.name}</p>
                  </div>
                  <span
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded-md border",
                      active
                        ? "border-primary bg-primary text-white"
                        : "border-border-strong",
                    )}
                  >
                    {active && <Check size={13} />}
                  </span>
                </button>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Schedule</CardTitle>
            {/* Mode switch: single post vs weekly batch. */}
            <div className="flex rounded-lg border border-border bg-surface-muted p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setScheduleMode("once")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition-colors",
                  scheduleMode === "once"
                    ? "bg-surface text-foreground shadow-sm"
                    : "text-muted hover:text-foreground",
                )}
              >
                <CalendarClock size={13} /> One-time
              </button>
              <button
                type="button"
                onClick={() => setScheduleMode("batch")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition-colors",
                  scheduleMode === "batch"
                    ? "bg-surface text-foreground shadow-sm"
                    : "text-muted hover:text-foreground",
                )}
              >
                <CalendarDays size={13} /> Weekly batch
              </button>
            </div>
          </CardHeader>

          {scheduleMode === "once" ? (
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <CalendarClock size={18} className="text-subtle" />
                <input
                  type="datetime-local"
                  value={scheduleAt}
                  onChange={(e) => setScheduleAt(e.target.value)}
                  className="h-9.5 flex-1 rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary/50"
                />
              </div>
              <p className="text-xs text-muted">
                Leave empty to publish at the next available slot. Times use your
                local timezone.
              </p>

              {warnings.length > 0 && (
                <div className="space-y-1.5 rounded-lg bg-warning-soft p-3">
                  {warnings.map((w) => (
                    <p
                      key={w}
                      className="flex items-start gap-2 text-xs text-warning"
                    >
                      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                      {w}
                    </p>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  variant="secondary"
                  onClick={() => submit(true)}
                  disabled={submitting || content.trim().length === 0}
                >
                  Save draft
                </Button>
                <Button
                  onClick={() => submit(false)}
                  disabled={!canPublish || submitting}
                >
                  {done ? (
                    <>
                      <Check size={16} /> Scheduled
                    </>
                  ) : scheduleAt ? (
                    <>
                      <CalendarClock size={16} /> Schedule post
                    </>
                  ) : (
                    <>
                      <Send size={16} /> Add to queue
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          ) : (
            <CardContent className="space-y-5">
              {/* Content source for the batch */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted">Post content</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBatchContentMode("ai")}
                    className={cn(
                      "flex items-start gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                      batchContentMode === "ai"
                        ? "border-primary/40 bg-primary-soft"
                        : "border-border hover:bg-surface-muted",
                    )}
                  >
                    <Sparkles size={15} className="mt-0.5 shrink-0 text-primary" />
                    <span>
                      <span className="font-medium">Generate a series</span>
                      <span className="block text-xs text-muted">
                        A distinct post per day from a theme
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBatchContentMode("repeat")}
                    className={cn(
                      "flex items-start gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                      batchContentMode === "repeat"
                        ? "border-primary/40 bg-primary-soft"
                        : "border-border hover:bg-surface-muted",
                    )}
                  >
                    <Repeat size={15} className="mt-0.5 shrink-0 text-primary" />
                    <span>
                      <span className="font-medium">Repeat this post</span>
                      <span className="block text-xs text-muted">
                        Same content in every slot
                      </span>
                    </span>
                  </button>
                </div>
              </div>

              {batchContentMode === "ai" ? (
                <div className="space-y-2">
                  <input
                    value={batchTopic}
                    onChange={(e) => setBatchTopic(e.target.value)}
                    placeholder="Series theme, e.g. lessons from our launch week"
                    className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary/50"
                  />
                  <select
                    value={batchTone}
                    onChange={(e) => setBatchTone(e.target.value)}
                    className="h-9 w-full rounded-lg border border-border bg-surface px-2 text-sm outline-none focus:border-primary/50"
                  >
                    {TONES.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </div>
              ) : (
                content.trim().length === 0 && (
                  <p className="rounded-lg bg-warning-soft p-2.5 text-xs text-warning">
                    Write your post in the Content box above — it’ll be scheduled
                    into every slot.
                  </p>
                )
              )}

              {/* Days of week */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted">Days</p>
                <div className="flex gap-1.5">
                  {DAY_LABELS.map((label, d) => {
                    const active = batchDays.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        title={DAY_NAMES[d]}
                        onClick={() => toggleDay(d)}
                        className={cn(
                          "h-9 w-9 rounded-full border text-sm font-medium transition-colors",
                          active
                            ? "border-primary bg-primary text-white"
                            : "border-border text-muted hover:bg-surface-muted",
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-1.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setBatchDays(p.days)}
                      className="rounded-md border border-border px-2 py-1 text-xs text-muted hover:bg-surface-muted hover:text-foreground"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Time + weeks */}
              <div className="flex flex-wrap items-end gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted">Time</p>
                  <input
                    type="time"
                    value={batchTime}
                    onChange={(e) => setBatchTime(e.target.value)}
                    className="h-9 rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary/50"
                  />
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted">Repeat for</p>
                  <select
                    value={batchWeeks}
                    onChange={(e) => setBatchWeeks(Number(e.target.value))}
                    className="h-9 rounded-lg border border-border bg-surface px-2 text-sm outline-none focus:border-primary/50"
                  >
                    {[1, 2, 3, 4].map((w) => (
                      <option key={w} value={w}>
                        {w} week{w > 1 ? "s" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Slot summary */}
              <div className="rounded-lg border border-border bg-surface-muted/50 p-3">
                {slots.length === 0 ? (
                  <p className="text-xs text-muted">
                    No upcoming slots — pick at least one day and a future time.
                  </p>
                ) : (
                  <>
                    <p className="text-sm font-medium text-foreground">
                      {slots.length} post{slots.length > 1 ? "s" : ""} will be
                      scheduled
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {slots
                        .slice(0, 3)
                        .map((s) => format(s, "EEE MMM d, h:mma"))
                        .join("  ·  ")}
                      {slots.length > 3 && `  ·  +${slots.length - 3} more`}
                    </p>
                  </>
                )}
              </div>

              {batchContentMode === "repeat" && warnings.length > 0 && (
                <div className="space-y-1.5 rounded-lg bg-warning-soft p-3">
                  {warnings.map((w) => (
                    <p
                      key={w}
                      className="flex items-start gap-2 text-xs text-warning"
                    >
                      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                      {w}
                    </p>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end pt-1">
                <Button onClick={submitBatch} disabled={!canBatch || submitting}>
                  {submitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      {batchContentMode === "ai" ? "Generating…" : "Scheduling…"}
                    </>
                  ) : done ? (
                    <>
                      <Check size={16} /> Scheduled
                    </>
                  ) : (
                    <>
                      <CalendarDays size={16} /> Schedule{" "}
                      {slots.length > 0 ? slots.length : ""} post
                      {slots.length === 1 ? "" : "s"}
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          )}
        </Card>
      </div>

      {/* Live preview */}
      <div className="xl:col-span-2">
        <div className="sticky top-6 space-y-4">
          <p className="text-sm font-medium text-muted">Live preview</p>
          {scheduleMode === "batch" && batchContentMode === "ai" ? (
            <Card className="p-6 text-center text-sm text-muted">
              <Sparkles size={20} className="mx-auto mb-2 text-primary" />
              {slots.length || "Your"} unique post
              {slots.length === 1 ? "" : "s"} will be generated from your theme
              when you schedule.
            </Card>
          ) : selectedPlatforms.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted">
              Select at least one account to preview.
            </Card>
          ) : (
            selectedPlatforms.map((p) => (
              <PostPreview
                key={p}
                platform={p}
                content={content}
                media={media}
                author={
                  selectedAccounts.find((a) => a.platform === p)?.displayName ??
                  ""
                }
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
