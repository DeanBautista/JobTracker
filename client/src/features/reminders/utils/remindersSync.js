import { useSyncExternalStore } from "react";

let version = 0;
const listeners = new Set();

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const notifyRemindersChanged = () => {
  version += 1;
  listeners.forEach((listener) => listener());
};

export const useRemindersVersion = () =>
  useSyncExternalStore(subscribe, () => version);
