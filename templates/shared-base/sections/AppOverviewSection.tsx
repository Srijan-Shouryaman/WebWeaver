"use client";

import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";

export interface MetricItem {
  label: string;
  value: string;
  delta: string;
}

export interface AppOverviewSectionProps {
  title?: string;
  metrics?: MetricItem[];
}

const DEFAULT_METRICS: MetricItem[] = [
  { label: "Active Projects", value: "12", delta: "+2 this week" },
  { label: "Published Routes", value: "38", delta: "99.98% uptime" },
  { label: "Median LCP", value: "0.9s", delta: "-180ms" },
];

/**
 * Surface B (Inner / App) view — clean, fast, strictly zero GSAP imports.
 */
export function AppOverviewSection({
  title = "Workspace Overview",
  metrics = DEFAULT_METRICS,
}: AppOverviewSectionProps) {
  return (
    <section
      data-section-id="app-overview"
      style={{ maxWidth: "1120px", margin: "0 auto", padding: "40px 24px" }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          marginBottom: "24px",
        }}
      >
        <h1 style={{ margin: 0, fontSize: "28px" }}>{title}</h1>
        <Button size="sm">New Page</Button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: "16px",
          marginBottom: "28px",
        }}
      >
        {metrics.map((m) => (
          <Card key={m.label}>
            <CardHeader>
              <CardDescription>{m.label}</CardDescription>
              <CardTitle className="ww-tabular" style={{ fontSize: "30px" }}>
                {m.value}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Badge>{m.delta}</Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="pages">
        <TabsList>
          <TabsTrigger value="pages">Pages</TabsTrigger>
          <TabsTrigger value="tokens">Tokens</TabsTrigger>
        </TabsList>
        <TabsContent value="pages" style={{ marginTop: "16px" }}>
          <Card>
            <CardHeader>
              <CardTitle>Compiled Routes</CardTitle>
              <CardDescription>
                Inner app routes stay code-split and exclude heavy landing GSAP effects.
              </CardDescription>
            </CardHeader>
          </Card>
        </TabsContent>
        <TabsContent value="tokens" style={{ marginTop: "16px" }}>
          <Card>
            <CardHeader>
              <CardTitle>Shared Theme Spine</CardTitle>
              <CardDescription>
                Consumes the exact CSS variables exported from Frappe Builder.
              </CardDescription>
            </CardHeader>
          </Card>
        </TabsContent>
      </Tabs>
    </section>
  );
}
