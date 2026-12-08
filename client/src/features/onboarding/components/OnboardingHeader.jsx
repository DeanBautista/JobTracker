import { Link } from "react-router-dom";
import logo from "@/assets/logo.png";

export default function OnboardingHeader({ onSkip, disabled }) {
  return (
    <header className="flex h-16 items-center justify-between border-b border-rule px-gutter">
      <Link to="/" aria-label="Job Tracker home" className="flex items-center gap-2.5 font-serif text-[19px] leading-none font-medium tracking-[-0.01em]">
        <img src={logo} alt="" className="size-8 object-contain" />
        Job Tracker
      </Link>
      <button
        type="button"
        onClick={onSkip}
        disabled={disabled}
        className="text-sm underline-offset-4 hover:underline disabled:opacity-50"
      >
        Skip for now
      </button>
    </header>
  );
}
