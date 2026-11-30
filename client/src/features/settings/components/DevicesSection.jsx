import useDevices from "../hooks/useDevices";
import { SavedMessage } from "./FormActions";
import SettingsPanel from "./SettingsPanel";

export default function DevicesSection({ active }) {
  const { devices, status, pendingId, actionError, signedOut, retry, signOut, signOutOthers } =
    useDevices();
  const busy = pendingId !== null;
  const hasOthers = devices.some((d) => !d.current);

  return (
    <SettingsPanel id="devices" active={active} title="Devices" lead="Where you are signed in.">
      {status === "loading" && (
        <p role="status" className="py-3 text-sm text-muted">
          Loading devices…
        </p>
      )}

      {status === "error" && (
        <div role="alert" className="flex flex-wrap items-center gap-3 py-3">
          <p className="text-sm text-danger">Could not load your devices.</p>
          <button type="button" onClick={retry} className="btn">
            Try again
          </button>
        </div>
      )}

      {status === "success" && (
        <>
          <ul>
            {devices.map((device, index) => (
              <li
                key={device.id}
                // Stagger by 40 ms, first 6 rows only.
                className={`flex flex-wrap items-center justify-between gap-3 border-t border-rule py-3.5 first:border-t-0 first:pt-0 ${
                  index < 6 ? "animate-rise" : ""
                }`}
                style={index < 6 ? { animationDelay: `${index * 40}ms` } : undefined}
              >
                <div>
                  {device.name}
                  <small className="block font-mono text-xs text-muted">last used {device.lastUsed}</small>
                </div>
                {device.current ? (
                  <span className="rounded bg-accent-soft px-2 py-0.5 font-mono text-[11px] font-medium tracking-[0.03em] whitespace-nowrap text-accent">
                    This device
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => signOut(device.id)}
                    aria-label={`Sign out ${device.name}`}
                    className="btn min-h-11 px-5 max-sm:flex-auto"
                  >
                    {pendingId === device.id ? "Signing out…" : "Sign out"}
                  </button>
                )}
              </li>
            ))}
          </ul>

          {actionError && (
            <p role="alert" className="mb-3 text-sm font-medium text-danger">
              {actionError}
            </p>
          )}

          <div className="mt-1.5 flex flex-wrap items-center gap-3.5 border-t border-rule pt-4.5">
            <button
              type="button"
              disabled={busy || !hasOthers}
              onClick={signOutOthers}
              className="btn btn-primary min-h-11 px-5 text-[15px] max-sm:flex-auto"
            >
              {pendingId === "others" ? "Signing out…" : "Sign out everywhere else"}
            </button>
            <SavedMessage show={signedOut}>Signed out</SavedMessage>
          </div>
        </>
      )}
    </SettingsPanel>
  );
}
