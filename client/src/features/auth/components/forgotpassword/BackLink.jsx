import { Link } from "react-router-dom";
import { ArrowLeftIcon } from "@/components/icons";

export default function BackLink({ to, children }) {
  return (
    <Link
      to={to}
      className="mb-5.5 inline-flex items-center gap-2 text-[14.5px] text-muted no-underline hover:text-ink"
    >
      <ArrowLeftIcon />
      {children}
    </Link>
  );
}