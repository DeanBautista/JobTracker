import { Link, useLocation, useNavigate } from "react-router-dom";
import logo from "@/assets/logo.png";

const columnTitle =
  "mb-2 font-mono text-[11px] leading-none font-medium tracking-[0.06em] text-muted uppercase";

function PlaceholderCard() {
  return (
    <div className="mb-2 h-14 rounded-md border border-dashed border-rule" />
  );
}

export default function NotFoundPage() {
  const { pathname, key } = useLocation();
  const navigate = useNavigate();

  // "default" means this is the first page of the visit, so there is nothing to go back to
  const canGoBack = key !== "default";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-rule">
        <div className="wrap flex h-16 items-center">
          <Link
            to="/"
            aria-label="Job Tracker home"
            className="flex items-center gap-2.5 font-serif text-[19px] leading-none font-medium tracking-[-0.01em]"
          >
            <img src={logo} alt="" className="size-8 object-contain" />
            Job Tracker
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center py-12">
        <div className="wrap grid items-center gap-12 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div>
            <p className="label">Error 404</p>
            <h1 className="mt-3.5 font-serif text-[clamp(2.5rem,5.4vw,4.3rem)] leading-[1.04] tracking-[-0.025em] text-balance">
              This page isn’t on the <em className="text-accent">board.</em>
            </h1>
            <p className="mt-5 max-w-[44ch] text-lg leading-[1.55] text-muted">
              The link may be broken, or the page may have been moved. Your jobs
              are not affected.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/" className="btn btn-primary min-h-11 px-5">
                Go to home
              </Link>
              {canGoBack && (
                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  className="btn min-h-11 px-5"
                >
                  Go back
                </button>
              )}
            </div>
          </div>

          <div
            aria-hidden="true"
            className="overflow-hidden rounded-[10px] border border-ink bg-surface"
          >
            <div className="flex justify-between border-b border-rule px-3.5 py-2.5 font-mono text-xs text-muted">
              <span>Board</span>
              <span>0 results</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5 bg-tint p-3.5">
              <div>
                <p className={columnTitle}>Wishlist</p>
                <PlaceholderCard />
                <PlaceholderCard />
              </div>
              <div>
                <p className={columnTitle}>Applied</p>
                <PlaceholderCard />
                <div className="-translate-x-0.5 -translate-y-1 rotate-2 rounded-md border border-ink bg-surface px-2.5 py-2 shadow-[3px_3px_0_var(--color-ink)]">
                  <p className="text-[13px] leading-snug font-semibold">
                    Page not found
                  </p>
                  <p className="truncate text-[11.5px] text-muted">
                    {pathname}
                  </p>
                  <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[10.5px] text-muted">
                    <span className="size-[7px] shrink-0 rounded-full bg-danger" />
                    Missing
                  </p>
                </div>
              </div>
              <div>
                <p className={columnTitle}>Offer</p>
                <PlaceholderCard />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
