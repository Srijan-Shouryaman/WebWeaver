import * as React from "react";
import { cn } from "../../lib/utils";

export function Separator({
  className,
  orientation = "horizontal",
  style,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { orientation?: "horizontal" | "vertical" }) {
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      className={cn(className)}
      style={{
        backgroundColor: "var(--border)",
        flexShrink: 0,
        ...(orientation === "horizontal"
          ? { height: "1px", width: "100%" }
          : { width: "1px", height: "100%" }),
        ...style,
      }}
      {...props}
    />
  );
}
