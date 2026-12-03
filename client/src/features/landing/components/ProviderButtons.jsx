import Button from "@/components/Button";
import { GitHubIcon, GoogleIcon } from "@/components/icons";
import { API_BASE_URL } from "@/lib/api";

// Placeholder: swap for your existing SocialButtons.jsx if it fits.
const PROVIDERS = [
  { name: "Google", path: "/auth/google", Icon: GoogleIcon },
  { name: "GitHub", path: "/auth/github", Icon: GitHubIcon },
];

export default function ProviderButtons() {
  return (
    <div className="grid gap-2.5">
      {PROVIDERS.map(({ name, path, Icon }) => (
        <Button key={name} as="a" href={`${API_BASE_URL}${path}`} fullWidth>
          <Icon />
          Continue with {name}
        </Button>
      ))}
    </div>
  );
}