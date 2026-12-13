import { SeoHead } from "../components/SeoHead";
import { AppOverviewSection } from "../shared/sections/AppOverviewSection";

export default function AppDashboardPage() {
  return (
    <main>
      <SeoHead
        title="Workspace — WebWeaver App"
        description="Clean inner application view with zero heavy GSAP scroll bundles."
      />
      <AppOverviewSection />
    </main>
  );
}
