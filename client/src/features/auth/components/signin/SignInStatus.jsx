import Button from "@/components/Button";
import { AlertCircleIcon, CheckCircleIcon, LockIcon, MailIcon } from "@/components/icons";
import StatusMessage from "@/components/StatusMessage";
import TextLink from "@/components/TextLink";

// UI only. `status` is one of: "notice" | "error" | "locked" | "unverified"
// Anything else renders nothing.
export default function SignInStatus({ status }) {
  switch (status) {
    case "notice":
      return (
        <StatusMessage
          variant="ok"
          icon={<CheckCircleIcon />}
          title="Your password was updated."
        >
          Log in with the new one.
        </StatusMessage>
      );

    case "error":
      return (
        <StatusMessage
          variant="error"
          role="alert"
          icon={<AlertCircleIcon />}
          title="Email or password is incorrect."
        >
          Check both and try again, or{" "}
          <TextLink to="/forgot-password">reset your password</TextLink>.
        </StatusMessage>
      );

    case "locked":
      return (
        <StatusMessage
          variant="error"
          role="alert"
          icon={<LockIcon />}
          title="Too many attempts."
        >
          Log in is paused for 15 minutes. You can{" "}
          <TextLink to="/forgot-password">reset your password</TextLink>{" "}
          instead.
        </StatusMessage>
      );

    case "unverified":
      return (
        <StatusMessage
          variant="info"
          icon={<MailIcon />}
          title="Verify your email first."
        >
          We sent a link to <b>alex@example.com</b>. It works for 24 hours.
          <div className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-2">
            <Button type="button" size="sm">
              Resend the link
            </Button>
            <span className="text-[13px] text-muted">
              You can ask for another link once a minute.
            </span>
          </div>
        </StatusMessage>
      );

    default:
      return null;
  }
}