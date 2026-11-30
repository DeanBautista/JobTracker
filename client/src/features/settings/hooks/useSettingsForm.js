import { useState } from "react";

// Shared form logic: values, validation, saving, and the "Saved" message.
export default function useSettingsForm({ initialValues, validate, onSave, resetOnSave = false }) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle"); // idle | saving | saved
  const [formError, setFormError] = useState("");

  const setValue = (name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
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
      if (resetOnSave) setValues(initialValues);
      setStatus("saved");
    } catch (error) {
      setStatus("idle");
      if (error.fields) setErrors(error.fields);
      else setFormError("Could not save. Please try again.");
    }
  };

  return { values, errors, status, formError, handleChange, handleSubmit };
}
