// src/components/CustomDatePicker.jsx
// A cross-browser date picker that always displays dd-MM-yyyy.
// Internally stores and returns values as "YYYY-MM-DD" strings so
// existing form logic is completely unchanged.

"use client";

import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { parseISO, isValid } from "date-fns";

/**
 * Props
 *  id         – forwarded to the underlying input for label association
 *  name       – field name (used to build synthetic onChange event)
 *  value      – ISO date string "YYYY-MM-DD" (or empty string)
 *  onChange   – receives a *synthetic* event-like object { target: { name, value } }
 *               where value is "YYYY-MM-DD" or "" – identical to a native <input type="date">
 *  readOnly   – when true, disables the picker
 *  required   – forwarded to the hidden input for form validation
 *  className  – extra classes applied to the visible input element
 *  placeholder – shown when no date is selected
 */
export default function CustomDatePicker({
  id,
  name,
  value = "",
  onChange,
  readOnly = false,
  required = false,
  className = "",
  placeholder = "DD-MM-YYYY",
  showMonthDropdown = true,
  showYearDropdown = true,
  dropdownMode = "select",
  scrollableYearDropdown = true,
  yearDropdownItemNumber = 100,
  ...rest
}) {
  // Convert ISO string → Date object for the picker
  const selectedDate = value && isValid(parseISO(value)) ? parseISO(value) : null;

  const handleChange = (date) => {
    if (!onChange) return;
    let iso = "";
    if (date && isValid(date)) {
      // Produce a local YYYY-MM-DD string (no UTC shift)
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const d = String(date.getDate()).padStart(2, "0");
      iso = `${y}-${m}-${d}`;
    }
    // Mimic a native input change event
    onChange({ target: { name: name ?? id ?? "", value: iso } });
  };

  return (
    <DatePicker
      id={id}
      name={name}
      selected={selectedDate}
      onChange={handleChange}
      dateFormat="dd-MM-yyyy"
      placeholderText={placeholder}
      disabled={readOnly}
      // Keep the calendar portal-mounted so it's not clipped by overflow:hidden modals
      popperProps={{ strategy: "fixed" }}
      showMonthDropdown={showMonthDropdown}
      showYearDropdown={showYearDropdown}
      dropdownMode={dropdownMode}
      scrollableYearDropdown={scrollableYearDropdown}
      yearDropdownItemNumber={yearDropdownItemNumber}
      {...rest}
      customInput={
        <input
          id={id}
          name={name}
          required={required}
          readOnly={readOnly}
          className={className}
          autoComplete="off"
        />
      }
    />
  );
}
