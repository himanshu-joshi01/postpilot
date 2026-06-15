"use client";

import { useState } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PlatformIcon } from "@/components/ui/platform-icon";
import { getPlatform } from "@/lib/platforms";
import { cn } from "@/lib/utils";

interface CalEvent {
  id: string;
  content: string;
  status: string;
  scheduledAt: string;
  platforms: string[];
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CalendarBoard({ events }: { events: CalEvent[] }) {
  const [cursor, setCursor] = useState(() => startOfMonth(new Date()));

  const gridStart = startOfWeek(startOfMonth(cursor));
  const gridEnd = endOfWeek(endOfMonth(cursor));
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  const eventsFor = (day: Date) =>
    events.filter((e) => isSameDay(new Date(e.scheduledAt), day));

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <h2 className="text-lg font-semibold">{format(cursor, "MMMM yyyy")}</h2>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setCursor((c) => addMonths(c, -1))}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-muted"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            onClick={() => setCursor(startOfMonth(new Date()))}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-muted hover:bg-surface-muted"
          >
            Today
          </button>
          <button
            onClick={() => setCursor((c) => addMonths(c, 1))}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-muted"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-border bg-surface-muted/50">
        {WEEKDAYS.map((d) => (
          <div
            key={d}
            className="px-2 py-2 text-center text-xs font-medium text-muted"
          >
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {days.map((day) => {
          const dayEvents = eventsFor(day);
          const inMonth = isSameMonth(day, cursor);
          return (
            <div
              key={day.toISOString()}
              className={cn(
                "min-h-28 border-b border-r border-border p-1.5",
                !inMonth && "bg-surface-muted/30",
              )}
            >
              <div className="mb-1 flex justify-end">
                <span
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-full text-xs",
                    isToday(day)
                      ? "bg-primary font-semibold text-white"
                      : inMonth
                        ? "text-foreground"
                        : "text-subtle",
                  )}
                >
                  {format(day, "d")}
                </span>
              </div>
              <div className="space-y-1">
                {dayEvents.slice(0, 3).map((e) => (
                  <div
                    key={e.id}
                    title={e.content}
                    className="flex items-center gap-1 rounded-md border-l-2 bg-surface-muted px-1.5 py-1"
                    style={{
                      borderColor:
                        getPlatform(e.platforms[0])?.color ?? "#64748b",
                    }}
                  >
                    <div className="flex -space-x-1">
                      {e.platforms.slice(0, 2).map((p) => (
                        <PlatformIcon key={p} platform={p} size={14} />
                      ))}
                    </div>
                    <span className="truncate text-[11px] text-foreground">
                      {format(new Date(e.scheduledAt), "h:mma")}{" "}
                      {e.content.slice(0, 24)}
                    </span>
                  </div>
                ))}
                {dayEvents.length > 3 && (
                  <p className="px-1 text-[11px] text-muted">
                    +{dayEvents.length - 3} more
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
