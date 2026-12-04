import { useCallback, useMemo, useState } from "react";
import AddJobDialog from "../components/addjob/AddJobDialog";
import AddJobContext from "./AddJobContext";

export default function AddJobProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);
  const [initialStage, setInitialStage] = useState("wishlist");
  const [draft, setDraft] = useState(null);
  const [failure, setFailure] = useState(null);

  // openAddJob({ stage }) presets the Stage field. Called with nothing (or with a click
  // event, which has no `stage`), it falls back to Wishlist.
  const openAddJob = useCallback((options) => {
    setInitialStage(options?.stage ?? "wishlist");
    setDraft(null);
    setFailure(null);
    setIsOpen(true);
  }, []);
  const closeAddJob = useCallback(() => setIsOpen(false), []);
  const reopenWithDraft = useCallback((values, nextFailure) => {
    setDraft(values);
    setFailure(nextFailure);
    setIsOpen(true);
  }, []);

  const value = useMemo(
    () => ({ isOpen, openAddJob, closeAddJob }),
    [isOpen, openAddJob, closeAddJob],
  );

  return (
    <AddJobContext.Provider value={value}>
      {children}
      {/* Mounted only while open, so the form starts fresh every time. */}
      {isOpen && (
        <AddJobDialog
          onClose={closeAddJob}
          onFailure={reopenWithDraft}
          initialStage={initialStage}
          initialValues={draft}
          initialFailure={failure}
        />
      )}
    </AddJobContext.Provider>
  );
}