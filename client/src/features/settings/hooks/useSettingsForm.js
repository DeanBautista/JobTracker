import { useState } from "react";

// Shared form logic: values, validation, saving, and the "Saved" message.
export default function useSettingsForm({
  initialValues,
  validate,
  onSave,
  onDirtyChange,
  resetOnSave = false,
}) {
  const [values, setValues] = useState(initialValues);
  const [savedValues, setSavedValues] = useState(initialValues);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle"); // idle | saving | saved
  const [formError, setFormError] = useState("");

  const setValue = (name, value) => {
    const nextValues = { ...values, [name]: value };
    const isDirty = Object.keys(nextValues).some((key) => nextValues[key] !== savedValues[key]);
    setValues(nextValues);
    setDirty(isDirty);
    onDirtyChange?.(isDirty);
    setErrors((prev) => ({ ...prev, [name]: undefined }));
    setStatus("idle");
    setFormError("");
  };

  // Spread onto text, number, password, radio, checkbox and select inputs.
  const handleChange = (event) => {
    const { name, type, value, checked } = event.target;
    setValue(name, type === "checkbox" ? checked : value);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (status === "saving") return;
    const form = event.currentTarget;

    const nextErrors = validate ? validate(values) : {};
    setErrors(nextErrors);
    setFormError("");

    const firstInvalid = Object.keys(nextErrors)[0];
    if (firstInvalid) {
      setStatus("idle");
      form.elements.namedItem(firstInvalid)?.focus();
      return;
    }

    setStatus("saving");
    try {
      await onSave(values);
      const nextSavedValues = resetOnSave ? initialValues : values;
      if (resetOnSave) setValues(initialValues);
      setSavedValues(nextSavedValues);
      setDirty(false);
      onDirtyChange?.(false);
      setStatus("saved");
    } catch (error) {
      setStatus("idle");
      const { form, ...fieldErrors } = error.fields ?? {};
      if (Object.keys(fieldErrors).length) setErrors(fieldErrors);
      setFormError(form || (Object.keys(fieldErrors).length ? "" : error.message || "Could not save. Please try again."));
    }
  };

  return { values, dirty, errors, status, formError, handleChange, handleSubmit };
}
