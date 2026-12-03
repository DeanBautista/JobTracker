import TextLink from "@/components/TextLink";
import DemoCallout from "./DemoCallout";

export default function AuthAltLinks({ prompt, linkLabel, to }) {
  return (
    <div className="grid gap-4 text-[14.5px]">
      <DemoCallout />
      <p>
        <span className="text-muted">{prompt}</span>{" "}
        <TextLink to={to}>{linkLabel}</TextLink>
      </p>
    </div>
  );
}