export default function ReminderToast({ onUndo }) {
  return (
    <div className="fixed inset-x-3 bottom-20 z-40 mx-auto flex w-fit animate-pop items-center gap-4 rounded-lg bg-ink py-2 pr-2 pl-4 text-sm text-on-ink shadow-float sm:bottom-6">
      <span>Marked done.</span>
      <button type="button" className="btn border-on-ink text-on-ink hover:bg-on-ink hover:text-ink" onClick={onUndo}>
        Undo
      </button>
    </div>
  );
}
