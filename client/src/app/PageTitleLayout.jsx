import { useEffect, useLayoutEffect } from "react";
import { Outlet, useLocation, useMatches } from "react-router-dom";

export default function PageTitleLayout() {
  const { pathname } = useLocation();
  const matches = useMatches();
  const title = matches.reduce(
    (currentTitle, match) => match.handle?.title ?? currentTitle,
    "Job Tracker"
  );

  useEffect(() => {
    document.title = title;
  }, [title]);

  useLayoutEffect(() => {
    window.scrollTo({ left: 0, top: 0, behavior: "instant" });
  }, [pathname]);

  return <Outlet />;
}
