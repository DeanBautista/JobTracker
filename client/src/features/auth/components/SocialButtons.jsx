import Button from "@/components/Button";
import { GitHubIcon, GoogleIcon } from "@/components/icons";
import { API_BASE_URL } from "@/lib/api";
const timezone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");

export default function SocialButtons() {
  return (
    <div className="grid gap-2.5">
      <Button as="a" href={`${API_BASE_URL}/auth/google?timezone=${timezone}`} fullWidth>
        <GoogleIcon />
        Continue with Google
      </Button>

      <Button as="a" href={`${API_BASE_URL}/auth/github?timezone=${timezone}`} fullWidth>
        <GitHubIcon />
        Continue with GitHub
      </Button>
    </div>
  );
}