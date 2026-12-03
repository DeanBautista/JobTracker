import { useEffect } from "react";
import { Outlet, useMatches } from "react-router-dom";

export default function PageTitleLayout() {
  const matches = useMatches();
  const title = matches.reduce(
    (currentTitle, match) => match.handle?.title ?? currentTitle,
    "Job Tracker"
  );

  useEffect(() => {
    document.title = title;
  }, [title]);

  return <Outlet />;
}
