import React, { useState, useEffect } from "react";
import {
  TextField,
  Button,
  Stack,
  Typography,
  Paper,
  CircularProgress,
  IconButton,
  Box,
  Divider
} from "@mui/material";
import { Add, Delete } from "@mui/icons-material";

const emptyMember = () => ({ name: "", age: "" });

const emptyForm = {
  household_id: "",
  house_number: "",
  street_name: "",
  household_representative: "",
  household_surname: "",
  year_of_residency: "",
  members: [emptyMember()]
};

const normalizeMemberItem = (item) => {
  if (!item) return null;
  if (typeof item === "object") {
    const name = String(item.name || "").trim();
    const age = item.age !== undefined && item.age !== null && String(item.age).trim() !== ""
      ? String(item.age)
      : "";
    if (!name && !age) return null;
    return { name, age };
  }
  const name = String(item).trim();
  return name ? { name, age: "" } : null;
};

const parseMembers = (data) => {
  const raw = data?.household_member;
  if (!raw) {
    if (data?.head_of_family) return [{ name: data.head_of_family, age: "" }];
    return [emptyMember()];
  }
  if (Array.isArray(raw)) {
    const list = raw.map(normalizeMemberItem).filter(Boolean);
    return list.length ? list : [emptyMember()];
  }
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const list = parsed.map(normalizeMemberItem).filter(Boolean);
      return list.length ? list : [emptyMember()];
    }
  } catch {
    // Legacy free-text format
  }
  const parts = String(raw)
    .split(/[\n,]+/)
    .map(normalizeMemberItem)
    .filter(Boolean);
  return parts.length ? parts : [emptyMember()];
};

const HouseholdForm = ({ initialData = {}, onSubmit, onCancel, loading = false }) => {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData?.id) {
      setForm({
        household_id: initialData.household_id || "",
        house_number: initialData.house_number || "",
        street_name: initialData.street_name || "",
        household_representative: initialData.household_representative || initialData.head_of_family || "",
        household_surname: initialData.household_surname || "",
        year_of_residency: initialData.year_of_residency ?? "",
        members: parseMembers(initialData)
      });
    } else {
      setForm(emptyForm);
      setErrors({});
    }
  }, [initialData]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleMemberChange = (index, field, value) => {
    setForm((prev) => {
      const members = [...prev.members];
      members[index] = { ...members[index], [field]: value };
      return { ...prev, members };
    });
    const errorKey = `member_${index}_${field}`;
    if (errors[errorKey]) {
      setErrors((prev) => ({ ...prev, [errorKey]: "" }));
    }
  };

  const addMember = () => {
    setForm((prev) => ({
      ...prev,
      members: [...prev.members, emptyMember()]
    }));
  };

  const removeMember = (index) => {
    setForm((prev) => {
      const members = prev.members.filter((_, i) => i !== index);
      return { ...prev, members: members.length ? members : [emptyMember()] };
    });
  };

  const validateForm = () => {
    const newErrors = {};
    if (!form.house_number.trim()) newErrors.house_number = "House number is required";
    if (!form.street_name.trim()) newErrors.street_name = "Street name is required";
    if (!form.household_representative.trim()) {
      newErrors.household_representative = "Household representative is required";
    }
    if (!form.household_surname.trim()) {
      newErrors.household_surname = "Household surname is required";
    }
    if (String(form.year_of_residency).trim() !== "") {
      const yearNum = Number(form.year_of_residency);
      const currentYear = new Date().getFullYear();
      if (!Number.isInteger(yearNum) || yearNum < 1900 || yearNum > currentYear) {
        newErrors.year_of_residency = `Enter a valid year between 1900 and ${currentYear}`;
      }
    }

    form.members.forEach((member, index) => {
      const hasName = String(member?.name || "").trim() !== "";
      const rawAge = String(member?.age ?? "").trim();
      if (!hasName) {
        newErrors[`member_${index}_name`] = "Member name is required";
      }
      if (rawAge === "") {
        newErrors[`member_${index}_age`] = "Age is required";
      } else {
        const ageNum = Number(rawAge);
        if (!Number.isInteger(ageNum) || ageNum < 0 || ageNum > 130) {
          newErrors[`member_${index}_age`] = "Enter a valid age (0–130)";
        }
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    const members = form.members
      .filter((m) => String(m?.name || "").trim() !== "")
      .map((m) => ({
        name: String(m.name).trim(),
        age: Number(m.age)
      }));

    onSubmit({
      household_id: form.household_id,
      house_number: form.house_number,
      street_name: form.street_name,
      household_representative: form.household_representative,
      household_surname: form.household_surname,
      year_of_residency: String(form.year_of_residency).trim() !== "" ? Number(form.year_of_residency) : null,
      household_member: members,
      total_family_member: members.length
    });
  };

  const memberCount = form.members.filter((m) => String(m?.name || "").trim() !== "").length;

  return (
    <form onSubmit={handleSubmit}>
      <Stack spacing={3} maxWidth={520} margin="0 auto" sx={{ pt: 2 }}>
        <Paper sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" gutterBottom sx={{ fontWeight: "bold" }}>
            {initialData?.id ? "Edit Household" : "Add Household"}
          </Typography>

          <Stack spacing={2}>
            <TextField
              label="Household ID"
              name="household_id"
              value={initialData?.id ? form.household_id : "Auto-generated"}
              disabled
              helperText={initialData?.id ? "Automatically assigned ID" : "Will be generated automatically upon saving (e.g., HH-0001)"}
              fullWidth
            />

            <TextField
              label="House number"
              name="house_number"
              value={form.house_number}
              onChange={handleChange}
              error={!!errors.house_number}
              helperText={errors.house_number}
              fullWidth
            />

            <TextField
              label="Street name"
              name="street_name"
              value={form.street_name}
              onChange={handleChange}
              error={!!errors.street_name}
              helperText={errors.street_name}
              fullWidth
            />

            <TextField
              label="Household representative"
              name="household_representative"
              value={form.household_representative}
              onChange={handleChange}
              error={!!errors.household_representative}
              helperText={errors.household_representative}
              fullWidth
              placeholder="Name of household representative"
            />

            <TextField
              label="Household surname"
              name="household_surname"
              value={form.household_surname}
              onChange={handleChange}
              error={!!errors.household_surname}
              helperText={errors.household_surname}
              fullWidth
              placeholder="Family surname"
            />

            <TextField
              label="Year of Residency (Year Moved In)"
              name="year_of_residency"
              type="number"
              value={form.year_of_residency}
              onChange={handleChange}
              error={!!errors.year_of_residency}
              helperText={
                errors.year_of_residency ||
                (() => {
                  const y = Number(form.year_of_residency);
                  const currentYear = new Date().getFullYear();
                  if (String(form.year_of_residency).trim() !== "" && Number.isInteger(y) && y >= 1900 && y <= currentYear) {
                    const diff = currentYear - y;
                    const label = diff <= 0 ? "Less than 1 year" : diff === 1 ? "1 year" : `${diff} years`;
                    return `Calculated residency: ${label} in the barangay`;
                  }
                  return "Enter the year the household started living in the barangay";
                })()
              }
              fullWidth
              placeholder="e.g., 2024"
              inputProps={{ min: 1900, max: new Date().getFullYear() }}
            />

            <Divider />

            <Box>
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: "bold" }}>
                  Household members
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Total: {memberCount}
                </Typography>
              </Box>

              <Stack spacing={1.5}>
                {form.members.map((member, index) => (
                  <Box
                    key={index}
                    sx={{
                      display: "flex",
                      flexDirection: { xs: "column", sm: "row" },
                      gap: 1,
                      alignItems: { xs: "stretch", sm: "flex-start" }
                    }}
                  >
                    <TextField
                      label={`Member ${index + 1} Name *`}
                      value={member.name || ""}
                      onChange={(e) => handleMemberChange(index, "name", e.target.value)}
                      error={!!errors[`member_${index}_name`]}
                      helperText={errors[`member_${index}_name`]}
                      fullWidth
                      placeholder="Enter member name"
                    />
                    <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
                      <TextField
                        label="Age *"
                        type="number"
                        value={member.age ?? ""}
                        onChange={(e) => handleMemberChange(index, "age", e.target.value)}
                        error={!!errors[`member_${index}_age`]}
                        helperText={errors[`member_${index}_age`]}
                        placeholder="e.g., 25"
                        inputProps={{ min: 0, max: 130 }}
                        sx={{ width: { xs: "100%", sm: 120 }, flexShrink: 0 }}
                      />
                      <IconButton
                        color="error"
                        onClick={() => removeMember(index)}
                        disabled={form.members.length === 1 && !String(member.name || "").trim()}
                        aria-label={`Remove member ${index + 1}`}
                        sx={{ mt: 0.5 }}
                      >
                        <Delete />
                      </IconButton>
                    </Box>
                  </Box>
                ))}
              </Stack>

              <Button
                startIcon={<Add />}
                onClick={addMember}
                sx={{ mt: 1.5 }}
                size="small"
              >
                Add member
              </Button>
            </Box>
          </Stack>
        </Paper>

        <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1.5} justifyContent="flex-end">
          {onCancel && (
            <Button variant="outlined" onClick={onCancel} disabled={loading}>
              Cancel
            </Button>
          )}
          <Button
            type="submit"
            variant="contained"
            disabled={loading}
            startIcon={loading ? <CircularProgress size={20} /> : null}
          >
            {loading ? "Saving..." : "Save Household"}
          </Button>
        </Stack>
      </Stack>
    </form>
  );
};

export default HouseholdForm;
