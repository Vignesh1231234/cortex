import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Button({
  className,
  variant = "primary",
  ...props
}: ComponentProps<"button"> & {
  variant?: "primary" | "neutral" | "ghost" | "danger";
}) {
  return (
    <button
      type="button"
      className={cn("button", `button-${variant}`, className)}
      {...props}
    />
  );
}
