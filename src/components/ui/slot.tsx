import { cloneElement, isValidElement, type ReactElement } from "react";
import { cn } from "@/lib/utils";

// Minimal Slot: merges the parent's className/props onto a single child
// element. Lets <Button asChild><Link/></Button> render an anchor with button
// styles, without pulling in a Radix dependency.
interface SlotProps {
  children?: React.ReactNode;
  className?: string;
  [key: string]: unknown;
}

export function Slot({ children, className, ...props }: SlotProps) {
  if (!isValidElement(children)) return null;
  const child = children as ReactElement<Record<string, unknown>>;
  const childProps = child.props;
  return cloneElement(child, {
    ...props,
    ...childProps,
    className: cn(className, childProps.className as string | undefined),
  });
}
