import * as React from "react";
import { cn } from "../../lib/utils";

export function Card({
  className,
  style,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("ww-surface", className)}
      style={{ padding: "24px", ...style }}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  style,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(className)}
      style={{ display: "flex", flexDirection: "column", gap: "6px", marginBottom: "16px", ...style }}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  style,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(className)}
      style={{ margin: 0, fontSize: "18px", fontWeight: 600, letterSpacing: "-0.015em", ...style }}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  style,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn("ww-prose", className)}
      style={{ margin: 0, fontSize: "14px", color: "var(--muted-foreground)", ...style }}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn(className)} {...props} />;
}

export function CardFooter({
  className,
  style,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(className)}
      style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "16px", ...style }}
      {...props}
    />
  );
}
