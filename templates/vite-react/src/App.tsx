import { lazy, Suspense } from "react";
import { Link, Route, Routes } from "react-router-dom";

const LandingPage = lazy(() => import("./routes/LandingPage"));
const AppDashboardPage = lazy(() => import("./routes/AppDashboardPage"));

export function App() {
  return (
    <div>
      <header
        style={{
          borderBottom: "1px solid var(--border)",
          padding: "14px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Link
          to="/"
          style={{
            color: "var(--foreground)",
            textDecoration: "none",
            fontWeight: 600,
            letterSpacing: "-0.02em",
          }}
        >
          WebWeaver
        </Link>
        <nav style={{ display: "flex", gap: "16px", fontSize: "14px" }}>
          <Link to="/" style={{ color: "var(--muted-foreground)", textDecoration: "none" }}>
            Landing
          </Link>
          <Link to="/app" style={{ color: "var(--muted-foreground)", textDecoration: "none" }}>
            App
          </Link>
        </nav>
      </header>

      <Suspense fallback={<div style={{ padding: "40px 24px" }}>Loading...</div>}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/app" element={<AppDashboardPage />} />
        </Routes>
      </Suspense>
    </div>
  );
}
