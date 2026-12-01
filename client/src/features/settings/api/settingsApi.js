import { api, getApiError } from "@/lib/api";
import { notifyRemindersChanged } from "@/features/reminders/utils/remindersSync";

const wait = (data) => new Promise((resolve) => setTimeout(() => resolve(data), 400));

async function saveSettings(path, values) {
  try {
    const { data } = await api.patch(path, values);
    return data;
  } catch (error) {
    const { message, fields } = getApiError(error);
    const formError = new Error(message);
    if (Object.keys(fields).length) formError.fields = fields;
    throw formError;
  }
}

let devices = [
  { id: "d1", name: "Chrome on Windows", lastUsed: "2 h ago", current: true },
  { id: "d2", name: "Safari on iPhone", lastUsed: "yesterday", current: false },
  { id: "d3", name: "Firefox on Linux", lastUsed: "12 days ago", current: false },
];

export const updateProfile = (values) => saveSettings("/settings/profile", values);
export const updatePreferences = (values) => saveSettings("/settings/preferences", values);
export const updateReminderSettings = async (values) => {
  const user = await saveSettings("/settings/reminders", values);
  notifyRemindersChanged();
  return user;
};
export const changePassword = (values) => wait(values); // POST /settings/password
export const setPassword = (values) => wait(values); // POST /settings/set-password
export const deleteAccount = (values) => wait(values); // POST /settings/delete

// Your HTML did not list a "get devices" route. Add one on the server.
export const getDevices = () => wait([...devices]);

// POST /settings/devices/{id}/sign-out
export const signOutDevice = (id) => {
  devices = devices.filter((device) => device.id !== id);
  return wait();
};

// POST /settings/devices/sign-out-others
export const signOutOtherDevices = () => {
  devices = devices.filter((device) => device.current);
  return wait();
};
