import * as React from "react";
import { cn } from "../../lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "secondary" | "outline";
}

export function Badge({
  className,
  variant = "secondary",
  style,
  ...props
}: BadgeProps) {
  const colors: React.CSSProperties =
    variant === "default"
      ? { backgroundColor: "var(--primary)", color: "var(--primary-foreground)" }
      : variant === "outline"
        ? { backgroundColor: "transparent", color: "var(--foreground)", border: "1px solid var(--border)" }
        : { backgroundColor: "var(--secondary)", color: "var(--secondary-foreground)" };

  return (
    <span
      className={cn(className)}
      style={{
        display: "inline-flex",
        alignItems: "center",
        borderRadius: "999px",
        padding: "3px 10px",
        fontSize: "12px",
        fontWeight: 500,
        lineHeight: 1.4,
        ...colors,
        ...style,
      }}
      {...props}
    />
  );
}
