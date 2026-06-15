import { cn } from "@/lib/utils";

// Initials avatar with a deterministic color derived from the name.
const COLORS = [
  "#4f46e5",
  "#0ea5e9",
  "#16a34a",
  "#db2777",
  "#ea580c",
  "#7c3aed",
];

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function Avatar({
  name,
  size = 36,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const color =
    COLORS[
      Math.abs(
        name.split("").reduce((a, c) => a + c.charCodeAt(0), 0),
      ) % COLORS.length
    ];
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full font-semibold text-white",
        className,
      )}
      style={{
        background: color,
        width: size,
        height: size,
        fontSize: size * 0.38,
      }}
    >
      {initials(name)}
    </span>
  );
}
