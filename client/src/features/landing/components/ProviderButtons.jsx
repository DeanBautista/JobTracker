import Button from "@/components/Button";
import { GitHubIcon, GoogleIcon } from "@/components/icons";

// Placeholder: swap for your existing SocialButtons.jsx if it fits.
const API_URL = import.meta.env.VITE_API_URL ?? "";

const PROVIDERS = [
  { name: "Google", path: "/auth/google", Icon: GoogleIcon },
  { name: "GitHub", path: "/auth/github", Icon: GitHubIcon },
];

export default function ProviderButtons() {
  return (
    <div className="grid gap-2.5">
      {PROVIDERS.map(({ name, path, Icon }) => (
        <Button key={name} as="a" href={`${API_URL}${path}`} fullWidth>
          <Icon />
          Continue with {name}
        </Button>
      ))}
    </div>
  );
}