"use client";

import * as React from "react";
import { cn } from "../../lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, style, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(className)}
    style={{
      width: "100%",
      height: "40px",
      padding: "0 12px",
      borderRadius: "calc(var(--radius) - 2px)",
      border: "1px solid var(--input)",
      backgroundColor: "var(--background)",
      color: "var(--foreground)",
      fontSize: "14px",
      ...style,
    }}
    {...props}
  />
));
Input.displayName = "Input";
