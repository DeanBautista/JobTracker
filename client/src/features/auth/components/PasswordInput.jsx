import { useState } from "react";
import Input from "@/components/Input";
import { EyeIcon, EyeOffIcon } from "@/components/icons";

// Password field with a show/hide toggle. Shared by the sign in and sign up forms.
export default function PasswordInput(props) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        {...props}
        type={isVisible ? "text" : "password"}
        className="pr-12"
      />

      <button
        type="button"
        onClick={() => setIsVisible((visible) => !visible)}
        aria-label={isVisible ? "Hide password" : "Show password"}
        aria-pressed={isVisible}
        className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted hover:text-ink"
      >
        {isVisible ? <EyeOffIcon /> : <EyeIcon />}
      </button>
    </div>
  );
}