import { useNavigate } from "react-router-dom";
import { SeoHead } from "../components/SeoHead";
import { LandingHeroSection } from "../shared/sections/LandingHeroSection";

export default function LandingPage() {
  const navigate = useNavigate();
  return (
    <main>
      <SeoHead
        title="WebWeaver — Marketing Landing"
        description="Flashy marketing surface compiled from Frappe Builder Design IR."
      />
      <LandingHeroSection onPrimaryCta={() => navigate("/app")} />
    </main>
  );
}
