const inRange = (value, min, max) => {
  const number = Number(value);
  return Number.isInteger(number) && number >= min && number <= max;
};

// Each validator returns { fieldName: message }. An empty object means valid.
export function validateProfile({ name, target_role, home_location }) {
  const errors = {};
  if (!name.trim()) errors.name = "Enter your name.";
  if (name.trim().length > 120) errors.name = "Name must be 120 characters or fewer.";
  if (target_role.length > 120) errors.target_role = "Must be 120 characters or fewer.";
  if (home_location.length > 120) errors.home_location = "Must be 120 characters or fewer.";
  return errors;
}

export function validateReminders({ weekly_goal, stale_days }) {
  const errors = {};
  if (!inRange(weekly_goal, 1, 100)) errors.weekly_goal = "Enter a number from 1 to 100.";
  if (!inRange(stale_days, 1, 365)) errors.stale_days = "Enter a number from 1 to 365.";
  return errors;
}

export function validateNewPassword({ current_password, new_password, confirm_password }) {
  const errors = {};
  if (current_password === "") errors.current_password = "Enter your current password.";
  if (new_password.length < 8) errors.new_password = "Use at least 8 characters.";
  if (!confirm_password) errors.confirm_password = "Confirm your new password.";
  else if (confirm_password !== new_password) errors.confirm_password = "Passwords do not match.";
  return errors;
}
