import React, { useState, useEffect } from "react";
import {
  TextField,
  Button,
  MenuItem,
  Stack,
  Box,
  CircularProgress,
  Typography,
  Autocomplete
} from "@mui/material";
import { PH_COMPLAINT_TYPES } from "../constants/complaintTypes";

const emptyForm = {
  complaint_id: "",
  complainant_name: "",
  complainant_id: null,
  respondent_name: "",
  respondent_id: null,
  complaint_type: "",
  date_filed: "",
  status: "Pending",
  incident_details: "",
};

const formatResidentName = (resident) =>
  [resident?.first_name, resident?.middle_name, resident?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

const findResidentMatch = (residents, id, name) => {
  if (id) {
    return residents.find((resident) => resident.id === id) || null;
  }
  if (!name) return null;
  const normalizedName = name.trim().toLowerCase();
  return (
    residents.find(
      (resident) => formatResidentName(resident).toLowerCase() === normalizedName
    ) || null
  );
};

const ComplaintForm = ({
  initialData = {},
  residents = [],
  onSubmit,
  onCancel,
  loading = false,
}) => {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [complainantSelection, setComplainantSelection] = useState(null);
  const [respondentSelection, setRespondentSelection] = useState(null);

  useEffect(() => {
    if (initialData?.id) {
      setForm({
        complaint_id: initialData.complaint_id || "",
        complainant_name: initialData.complainant_name || "",
        complainant_id: initialData.complainant_id || null,
        respondent_name: initialData.respondent_name || "",
        respondent_id: initialData.respondent_id || null,
        complaint_type: initialData.complaint_type || "",
        date_filed: initialData.date_filed ? String(initialData.date_filed).split("T")[0] : "",
        status: initialData.status || "Pending",
        incident_details: initialData.incident_details || "",
      });
      setComplainantSelection(
        findResidentMatch(
          residents,
          initialData.complainant_id,
          initialData.complainant_name
        )
      );
      setRespondentSelection(
        findResidentMatch(
          residents,
          initialData.respondent_id,
          initialData.respondent_name
        )
      );
    } else {
      setForm(emptyForm);
      setErrors({});
      setComplainantSelection(null);
      setRespondentSelection(null);
    }
  }, [initialData, residents]);

  const validateForm = () => {
    const newErrors = {};

    if (!form.complaint_id.trim()) newErrors.complaint_id = "Complaint ID is required";
    if (!form.complainant_name.trim()) newErrors.complainant_name = "Complainant name is required";
    if (!form.respondent_name.trim()) newErrors.respondent_name = "Person complained about is required";
    if (!form.complaint_type.trim()) newErrors.complaint_type = "Complaint type is required";
    if (!form.date_filed) newErrors.date_filed = "Date filed is required";
    if (!form.status) newErrors.status = "Status is required";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (errors[e.target.name]) {
      setErrors({ ...errors, [e.target.name]: "" });
    }
  };

  const handleResidentChange = (fieldPrefix, setSelection) => (_, newValue) => {
    if (typeof newValue === "string") {
      setSelection(null);
      setForm((prev) => ({
        ...prev,
        [`${fieldPrefix}_name`]: newValue,
        [`${fieldPrefix}_id`]: null,
      }));
      return;
    }

    setSelection(newValue);
    setForm((prev) => ({
      ...prev,
      [`${fieldPrefix}_name`]: newValue ? formatResidentName(newValue) : "",
      [`${fieldPrefix}_id`]: newValue?.id || null,
    }));

    if (errors[`${fieldPrefix}_name`]) {
      setErrors((prev) => ({ ...prev, [`${fieldPrefix}_name`]: "" }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validateForm()) {
      onSubmit(form);
    }
  };

  const statusOptions = [
    "Pending",
    "Under Investigation",
    "Resolved",
    "Dismissed",
  ];

  const today = new Date().toISOString().split("T")[0];

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ mt: 1 }}>
      <Stack spacing={2.5}>
        {initialData.id && (
          <Box sx={{ bgcolor: "info.50", p: 2, borderRadius: 1, border: "1px solid", borderColor: "info.200" }}>
            <Typography variant="body2" color="info.main" fontWeight="medium">
              Editing Complaint #{initialData.complaint_id || initialData.id}
            </Typography>
          </Box>
        )}

        <TextField
          name="complaint_id"
          label="Complaint ID *"
          value={form.complaint_id}
          onChange={handleChange}
          fullWidth
          error={!!errors.complaint_id}
          helperText={errors.complaint_id || "Enter a unique complaint identifier"}
          placeholder="e.g., CMP-001, 2024-001, etc."
        />

        <Autocomplete
          freeSolo
          options={residents}
          getOptionLabel={(option) =>
            typeof option === "string" ? option : formatResidentName(option)
          }
          value={complainantSelection || form.complainant_name || ""}
          onChange={handleResidentChange("complainant", setComplainantSelection)}
          onInputChange={(_, newInputValue, reason) => {
            if (reason === "input") {
              setComplainantSelection(null);
              setForm((prev) => ({
                ...prev,
                complainant_name: newInputValue,
                complainant_id: null,
              }));
            }
          }}
          isOptionEqualToValue={(option, value) =>
            typeof value === "string"
              ? formatResidentName(option) === value
              : option.id === value.id
          }
          renderInput={(params) => (
            <TextField
              {...params}
              label="Complainant Name *"
              error={!!errors.complainant_name}
              helperText={
                errors.complainant_name ||
                "Select a resident or type the complainant's full name"
              }
              placeholder="Search or enter complainant name"
            />
          )}
        />

        <Autocomplete
          freeSolo
          options={residents}
          getOptionLabel={(option) =>
            typeof option === "string" ? option : formatResidentName(option)
          }
          value={respondentSelection || form.respondent_name || ""}
          onChange={handleResidentChange("respondent", setRespondentSelection)}
          onInputChange={(_, newInputValue, reason) => {
            if (reason === "input") {
              setRespondentSelection(null);
              setForm((prev) => ({
                ...prev,
                respondent_name: newInputValue,
                respondent_id: null,
              }));
            }
          }}
          isOptionEqualToValue={(option, value) =>
            typeof value === "string"
              ? formatResidentName(option) === value
              : option.id === value.id
          }
          renderInput={(params) => (
            <TextField
              {...params}
              label="Person Complained About *"
              error={!!errors.respondent_name}
              helperText={
                errors.respondent_name ||
                "Select a resident to link this complaint to their record"
              }
              placeholder="Search or enter person complained about"
            />
          )}
        />

        <TextField
          select
          name="complaint_type"
          label="Complaint Type *"
          value={form.complaint_type}
          onChange={handleChange}
          fullWidth
          error={!!errors.complaint_type}
          helperText={errors.complaint_type || "Select the type of barangay complaint"}
        >
          <MenuItem value="">
            <em>Select complaint type</em>
          </MenuItem>
          {PH_COMPLAINT_TYPES.map((type) => (
            <MenuItem key={type} value={type}>
              {type}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          name="date_filed"
          label="Date Filed *"
          type="date"
          value={form.date_filed}
          onChange={handleChange}
          InputLabelProps={{ shrink: true }}
          fullWidth
          error={!!errors.date_filed}
          helperText={errors.date_filed || "Date when the complaint was filed"}
          inputProps={{ max: today }}
        />

        <TextField
          select
          name="status"
          label="Status *"
          value={form.status}
          onChange={handleChange}
          fullWidth
          error={!!errors.status}
          helperText={errors.status}
        >
          {statusOptions.map((status) => (
            <MenuItem key={status} value={status}>
              {status}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          name="incident_details"
          label="Incident Details"
          value={form.incident_details}
          onChange={handleChange}
          multiline
          rows={6}
          fullWidth
          placeholder="Describe the incident in detail including date, time, location, witnesses, and evidence..."
          helperText="Provide comprehensive details about the complaint"
        />

        <Box sx={{ display: "flex", gap: 2, justifyContent: "flex-end", pt: 2 }}>
          <Button
            onClick={onCancel}
            disabled={loading}
            variant="outlined"
            sx={{ minWidth: 100 }}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={loading}
            sx={{ minWidth: 140 }}
            startIcon={loading ? <CircularProgress size={20} /> : null}
          >
            {loading ? "Saving..." : initialData.id ? "Update Complaint" : "Submit Complaint"}
          </Button>
        </Box>

        <Typography variant="caption" color="text.secondary" sx={{ mt: 1, textAlign: "center" }}>
          * Required fields
        </Typography>
      </Stack>
    </Box>
  );
};

export default ComplaintForm;
