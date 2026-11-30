// MOCK API: nothing is saved yet. Replace each body with your real request.
// To show errors, throw an Error. For field errors, also set error.fields,
// e.g. { name: "Enter your name." }, using the same keys as the form values.

const wait = (data) => new Promise((resolve) => setTimeout(() => resolve(data), 400));

let devices = [
  { id: "d1", name: "Chrome on Windows", lastUsed: "2 h ago", current: true },
  { id: "d2", name: "Safari on iPhone", lastUsed: "yesterday", current: false },
  { id: "d3", name: "Firefox on Linux", lastUsed: "12 days ago", current: false },
];

export const updateProfile = (values) => wait(values); // POST /settings/profile
export const updatePreferences = (values) => wait(values); // POST /settings/preferences
export const updateReminderSettings = (values) => wait(values); // POST /settings/reminders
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
