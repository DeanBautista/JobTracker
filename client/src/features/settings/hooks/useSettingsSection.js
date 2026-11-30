import { useSearchParams } from "react-router-dom";
import { SECTIONS } from "../utils/settingsOptions";

// Reads /settings?section=... and falls back to "profile".
export default function useSettingsSection() {
  const [params] = useSearchParams();
  const requested = params.get("section");
  return SECTIONS.some((s) => s.key === requested) ? requested : "profile";
}
