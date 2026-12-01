const DEFAULT_PAGE_PATHS = {
  dashboard: "/dashboard",
  board: "/board",
  list: "/jobs",
};

export default function getDefaultPagePath(user) {
  return DEFAULT_PAGE_PATHS[user?.default_page] ?? "/dashboard";
}
