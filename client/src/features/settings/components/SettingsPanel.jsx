// All panels stay mounted so unsaved input survives a tab switch.
// `.card` includes animate-rise, which replays each time a panel is shown.
export default function SettingsPanel({ id, active, title, lead, children }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      hidden={!active}
      className="card p-[clamp(18px,3vw,28px)]"
    >
      <h2 id={`${id}-title`} className="font-serif text-[1.45rem] leading-tight font-medium tracking-[-0.01em]">
        {title}
      </h2>
      {lead && <p className="mt-1 mb-5.5 text-[15px] text-muted">{lead}</p>}
      {children}
    </section>
  );
}
