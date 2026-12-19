import React, { useEffect, useState, useRef } from 'react'
import PropTypes from 'prop-types'
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Grid,
  MenuItem,
  CircularProgress,
  Alert,
  Avatar,
  Box,
  FormControlLabel,
  Checkbox,
  FormGroup
} from '@mui/material'
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera'
import UploadIcon from '@mui/icons-material/Upload'
import { createResident, updateResident } from '../api/residentsApi'

const initialForm = {
  first_name: '',
  middle_name: '',
  last_name: '',
  dob: '',
  gender: '',
  civil_status: '',
  place_of_birth: '',
  nationality: '',
  employment_status: '',
  special_classification: '',
  year_of_residency: '',
  address: '',
  photo: null,
  is_voter: false // Add this field
}

export default function ResidentForm({ open, resident, onClose }) {
  const [form, setForm] = useState(initialForm)
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const videoRef = useRef(null)
  const streamRef = useRef(null)

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
  }

  useEffect(() => {
    if (!open) {
      stopCamera()
      setCameraError('')
      return
    }
    if (resident && resident.id) {
      setForm({
        ...initialForm,
        ...resident,
        dob: resident.dob ? String(resident.dob).substring(0, 10) : '',
        nationality: resident.nationality || '',
        employment_status: resident.employment_status || '',
        special_classification: resident.special_classification || '',
        year_of_residency: resident.year_of_residency ?? '',
        photo: null, // Reset for new upload
        is_voter: resident.is_voter || false // Add this
      })
      setPreview(resident.photo || null)
    } else {
      setForm(initialForm)
      setPreview(null)
      setError('')
    }
  }, [open, resident])

  useEffect(() => {
    if (!cameraActive || !videoRef.current || !streamRef.current) return
    videoRef.current.srcObject = streamRef.current
  }, [cameraActive])

  useEffect(() => () => stopCamera(), [])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  const handleCheckboxChange = (e) => {
    const { name, checked } = e.target
    setForm(prev => ({ ...prev, [name]: checked }))
  }

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      stopCamera()
      setForm(prev => ({ ...prev, photo: file }))
      setPreview(URL.createObjectURL(file))
    }
    e.target.value = ''
  }

  const startCamera = async () => {
    setCameraError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera is not supported in this browser. Please upload a photo instead.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      })
      streamRef.current = stream
      setCameraActive(true)
    } catch (err) {
      const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError'
      setCameraError(
        denied
          ? 'Camera access was denied. Please allow camera permission or upload a photo instead.'
          : 'Unable to access camera. Please upload a photo instead.'
      )
    }
  }

  const capturePhoto = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)

    canvas.toBlob((blob) => {
      if (!blob) return
      const file = new File([blob], `resident-photo-${Date.now()}.jpg`, { type: 'image/jpeg' })
      setForm((prev) => ({ ...prev, photo: file }))
      setPreview(URL.createObjectURL(blob))
      stopCamera()
    }, 'image/jpeg', 0.9)
  }

  const handleSave = async () => {
    setError('')
    if (!form.first_name.trim() || !form.last_name.trim()) {
      setError('First name and last name are required.')
      return
    }
    if (String(form.year_of_residency).trim() !== '') {
      const y = Number(form.year_of_residency)
      const currentYear = new Date().getFullYear()
      if (!Number.isInteger(y) || y < 1900 || y > currentYear) {
        setError(`Year of residency must be a valid year between 1900 and ${currentYear}.`)
        return
      }
    }

    setLoading(true)
    try {
      if (resident && resident.id) {
        await updateResident(resident.id, form)
      } else {
        await createResident(form)
      }
      setLoading(false)
      stopCamera()
      if (onClose) onClose()
      setForm(initialForm)
      setPreview(null)
    } catch (err) {
      setLoading(false)
      const msg = err?.response?.data?.message || err.message || 'Failed to save resident'
      setError(msg)
    }
  }

  const handleCancel = () => {
    stopCamera()
    setCameraError('')
    setForm(initialForm)
    setPreview(null)
    setError('')
    if (onClose) onClose()
  }

  return (
    <Dialog 
      open={open} 
      onClose={handleCancel} 
      fullWidth 
      maxWidth="sm"
      disableRestoreFocus={false}
      disableEnforceFocus={false}
    >
      <DialogTitle>{resident ? 'Edit Resident' : 'Add Resident'}</DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <Grid container spacing={2}>
          {/* Photo: upload or live camera */}
          <Grid size={{ xs: 12 }} textAlign="center">
            <Box display="flex" flexDirection="column" alignItems="center" gap={1}>
              {cameraActive ? (
                <Box
                  sx={{
                    width: '100%',
                    maxWidth: 320,
                    borderRadius: 1,
                    overflow: 'hidden',
                    bgcolor: 'black'
                  }}
                >
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    style={{ width: '100%', display: 'block' }}
                  />
                </Box>
              ) : (
                <Avatar
                  src={preview}
                  alt="Resident photo"
                  sx={{ width: 100, height: 100 }}
                />
              )}

              {cameraError && (
                <Alert severity="warning" sx={{ width: '100%' }}>
                  {cameraError}
                </Alert>
              )}

              <Box display="flex" flexWrap="wrap" justifyContent="center" gap={1}>
                {cameraActive ? (
                  <>
                    <Button variant="contained" onClick={capturePhoto} startIcon={<PhotoCameraIcon />}>
                      Capture Photo
                    </Button>
                    <Button variant="outlined" onClick={stopCamera}>
                      Cancel
                    </Button>
                  </>
                ) : (
                  <>
                    <Button variant="contained" component="label" startIcon={<UploadIcon />}>
                      Upload Photo
                      <input hidden accept="image/*" type="file" onChange={handleFileChange} />
                    </Button>
                    <Button variant="outlined" onClick={startCamera} startIcon={<PhotoCameraIcon />}>
                      Use Camera
                    </Button>
                  </>
                )}
              </Box>
            </Box>
          </Grid>

          {/* Form Fields */}
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField label="First name" name="first_name" value={form.first_name} onChange={handleChange} fullWidth required />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField label="Middle name" name="middle_name" value={form.middle_name} onChange={handleChange} fullWidth />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField label="Last name" name="last_name" value={form.last_name} onChange={handleChange} fullWidth required />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Date of birth" name="dob" type="date" value={form.dob} onChange={handleChange} fullWidth InputLabelProps={{ shrink: true }} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select label="Gender" name="gender" value={form.gender} onChange={handleChange} fullWidth>
              <MenuItem value="">Select</MenuItem>
              <MenuItem value="Male">Male</MenuItem>
              <MenuItem value="Female">Female</MenuItem>
              <MenuItem value="Other">Other</MenuItem>
            </TextField>
          </Grid> 
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Civil status" name="civil_status" value={form.civil_status} onChange={handleChange} fullWidth />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Nationality" name="nationality" value={form.nationality} onChange={handleChange} placeholder="e.g., Filipino" fullWidth />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <TextField label="Place of birth" name="place_of_birth" value={form.place_of_birth} onChange={handleChange} fullWidth />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select label="Employment Status" name="employment_status" value={form.employment_status} onChange={handleChange} fullWidth>
              <MenuItem value="">Select</MenuItem>
              <MenuItem value="Employed">Employed</MenuItem>
              <MenuItem value="Self-Employed">Self-Employed</MenuItem>
              <MenuItem value="Unemployed">Unemployed</MenuItem>
              <MenuItem value="Student">Student</MenuItem>
              <MenuItem value="Retired">Retired</MenuItem>
              <MenuItem value="Homemaker">Homemaker</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select label="Special Classification" name="special_classification" value={form.special_classification} onChange={handleChange} fullWidth>
              <MenuItem value="">None</MenuItem>
              <MenuItem value="PWD">PWD</MenuItem>
              <MenuItem value="Senior Citizen">Senior Citizen</MenuItem>
              <MenuItem value="Solo Parent">Solo Parent</MenuItem>
              <MenuItem value="Indigenous People">Indigenous People</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 12 }}>
            <TextField
              label="Year of Residency (Year Moved In)"
              name="year_of_residency"
              type="number"
              value={form.year_of_residency}
              onChange={handleChange}
              fullWidth
              placeholder="e.g., 2020"
              inputProps={{ min: 1900, max: new Date().getFullYear() }}
              helperText={(() => {
                const y = Number(form.year_of_residency)
                const currentYear = new Date().getFullYear()
                if (String(form.year_of_residency).trim() !== '' && Number.isInteger(y) && y >= 1900 && y <= currentYear) {
                  const diff = currentYear - y
                  const label = diff <= 0 ? 'Less than 1 year' : diff === 1 ? '1 year' : `${diff} years`
                  return `Calculated residency: ${label} in the barangay`
                }
                return 'Enter the year the resident started living in the barangay'
              })()}
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <TextField label="Address" name="address" value={form.address} onChange={handleChange} fullWidth />
          </Grid>
          
          {/* Add is_voter checkbox */}
          <Grid size={{ xs: 12 }}>
            <FormGroup>
              <FormControlLabel
                control={
                  <Checkbox
                    name="is_voter"
                    checked={form.is_voter}
                    onChange={handleCheckboxChange}
                  />
                }
                label="Is Registered Voter?"
              />
            </FormGroup>
          </Grid>
        </Grid>
      </DialogContent>

      <DialogActions>
        <Button onClick={handleCancel} disabled={loading}>Cancel</Button>
        <Button
          variant="contained"
          onClick={handleSave}
          disabled={loading}
          startIcon={loading ? <CircularProgress size={18} /> : null}
        >
          {loading ? 'Saving...' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

ResidentForm.propTypes = {
  open: PropTypes.bool,
  resident: PropTypes.object,
  onClose: PropTypes.func
}