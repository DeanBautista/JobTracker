import { api, getApiError } from "@/lib/api";
import { notifyRemindersChanged } from "@/features/reminders/utils/remindersSync";

async function saveSettings(path, values, method = "patch") {
  try {
    const response =
      method === "delete"
        ? await api.delete(path, { data: values })
        : await api[method](path, values);
    const { data } = response;
    return data;
  } catch (error) {
    const { message, fields } = getApiError(error);
    const formError = new Error(message);
    if (Object.keys(fields).length) formError.fields = fields;
    throw formError;
  }
}

export const updateProfile = (values) => saveSettings("/settings/profile", values);
export const updatePreferences = (values) => saveSettings("/settings/preferences", values);
export const updateReminderSettings = async (values) => {
  const user = await saveSettings("/settings/reminders", values);
  notifyRemindersChanged();
  return user;
};
export const changePassword = ({ current_password, new_password }) =>
  saveSettings("/settings/password", { current_password, new_password }, "post");
export const setPassword = ({ new_password }) =>
  saveSettings("/settings/set-password", { new_password }, "post");
export const deleteAccount = ({ confirm_name }) =>
  saveSettings("/settings/account", { confirm_name }, "delete");
