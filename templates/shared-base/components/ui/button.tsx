"use client";

import * as React from "react";
import { cn } from "../../lib/utils";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: "ww-btn-primary",
  secondary: "ww-btn-secondary",
  outline: "ww-btn-outline",
  ghost: "ww-btn-ghost",
};

const SIZE_STYLE: Record<ButtonSize, React.CSSProperties> = {
  sm: { height: "34px", padding: "0 12px", fontSize: "13px" },
  md: { height: "40px", padding: "0 16px", fontSize: "14px" },
  lg: { height: "46px", padding: "0 22px", fontSize: "15px" },
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", style, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn("ww-btn", VARIANT_CLASS[variant], className)}
      style={{ ...SIZE_STYLE[size], ...style }}
      {...props}
    />
  ),
);
Button.displayName = "Button";
