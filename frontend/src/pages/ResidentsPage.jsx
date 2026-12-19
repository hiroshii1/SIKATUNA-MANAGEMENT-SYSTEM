import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../components/AuthContext';
import {
  Box,
  Typography,
  Button,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
  TablePagination,
  Avatar,
  Paper,
  IconButton,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Card,
  CardContent,
  Grid,
  Switch,
  FormControlLabel,
  TextField,
  InputAdornment,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Alert,
  CircularProgress
} from '@mui/material';

import {
  Edit,
  Add,
  Person,
  HowToVote,
  Search,
  Clear,
  Male,
  Female,
  Info,
  TransferWithinAStation,
  RestoreFromTrash,
  Gavel
} from '@mui/icons-material';
import { getResidents, transferOutResident, restoreResident, getResidentComplaints } from '../api/residentsApi';
import ResidentForm from '../components/residentForm';

const useDebounce = (callback, delay) => {
  const timeoutRef = useRef(null);

  return (...args) => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = setTimeout(() => {
      callback(...args);
    }, delay);
  };
};

export default function ResidentsPage() {
  const { isSuperAdmin } = useAuth();
  const superAdmin = isSuperAdmin();
  const [searchParams] = useSearchParams();
  const statusView = searchParams.get('status') === 'inactive' ? 'inactive' : 'active';
  const isInactiveView = statusView === 'inactive';
  const [residents, setResidents] = useState([]);
  const [editing, setEditing] = useState(null);
  const [openForm, setOpenForm] = useState(false);
  const [selectedResident, setSelectedResident] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [residentComplaints, setResidentComplaints] = useState([]);
  const [complaintsLoading, setComplaintsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [imageErrors, setImageErrors] = useState({});

  // Pagination state (keeps DOM & photo requests lightweight)
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(15);

  // Transfer Out state
  const [transferDialogOpen, setTransferDialogOpen] = useState(false);
  const [transferTarget, setTransferTarget] = useState(null);
  const [transferRemarks, setTransferRemarks] = useState('');
  const [transferLoading, setTransferLoading] = useState(false);
  const [transferError, setTransferError] = useState('');

  // Restore state
  const [restoreDialogOpen, setRestoreDialogOpen] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState(null);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [restoreError, setRestoreError] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [genderFilter, setGenderFilter] = useState('all');
  const [voterFilter, setVoterFilter] = useState('all');
  const [specialClassFilter, setSpecialClassFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name-asc');

  const SPECIAL_CLASSIFICATIONS = ['PWD', 'Senior Citizen', 'Solo Parent', 'Indigenous People'];

  const load = async () => {
    try {
      setLoading(true);
      setImageErrors({});
      const res = await getResidents(statusView);
      setResidents(res.data || []);
      setPage(0);
    } catch (err) {
      console.error('Error loading residents:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusView]);

  const debouncedSearch = useDebounce((value) => {
    setSearchTerm(value);
  }, 300);

  const handleSearchChange = (event) => {
    if (superAdmin) {
      debouncedSearch(event.target.value);
    }
  };

  const handleClearSearch = () => {
    if (superAdmin) {
      setSearchTerm('');
    }
  };

  const handleImageError = (residentId) => {
    setImageErrors(prev => ({ ...prev, [residentId]: true }));
  };

  const formatYearsOfResidency = (startYear) => {
    if (!startYear) return null;
    const year = Number(startYear);
    if (Number.isNaN(year) || year < 1900) return null;
    const years = new Date().getFullYear() - year;
    if (years <= 0) return 'Less than 1 year';
    return years === 1 ? '1 year' : `${years} years`;
  };

  const filteredResidents = useMemo(() => {
    let results = [...residents];

    if (superAdmin) {
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        results = results.filter(resident =>
          (resident.first_name?.toLowerCase().includes(term)) ||
          (resident.last_name?.toLowerCase().includes(term)) ||
          (resident.middle_name?.toLowerCase().includes(term)) ||
          (resident.address?.toLowerCase().includes(term)) ||
          (resident.year_of_residency?.toString().includes(term)) ||
          (formatYearsOfResidency(resident.year_of_residency)?.toLowerCase().includes(term)) ||
          (resident.id?.toString().includes(term))
        );
      }

      if (genderFilter !== 'all') {
        results = results.filter(resident =>
          resident.gender?.toLowerCase() === genderFilter.toLowerCase()
        );
      }

      if (voterFilter !== 'all') {
        const isVoter = voterFilter === 'voter';
        results = results.filter(resident => resident.is_voter === isVoter);
      }

      if (specialClassFilter !== 'all') {
        results = results.filter(resident =>
          (resident.special_classification || '').toLowerCase() === specialClassFilter.toLowerCase()
        );
      }

      results.sort((a, b) => {
        switch (sortBy) {
          case 'name-asc':
            return `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`);
          case 'name-desc':
            return `${b.first_name} ${b.last_name}`.localeCompare(`${a.first_name} ${a.last_name}`);
          case 'age-asc':
            return new Date(a.dob) - new Date(b.dob);
          case 'age-desc':
            return new Date(b.dob) - new Date(a.dob);
          case 'id-asc':
            return a.id - b.id;
          case 'id-desc':
            return b.id - a.id;
          default:
            return 0;
        }
      });
    } else {
      results.sort((a, b) =>
        `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`)
      );
    }

    return results;
  }, [residents, searchTerm, genderFilter, voterFilter, specialClassFilter, sortBy, superAdmin]);

  // Reset to first page when filters change
  useEffect(() => {
    setPage(0);
  }, [searchTerm, genderFilter, voterFilter, specialClassFilter, sortBy]);

  const paginatedResidents = useMemo(() => {
    const start = page * rowsPerPage;
    return filteredResidents.slice(start, start + rowsPerPage);
  }, [filteredResidents, page, rowsPerPage]);

  const residentCounts = useMemo(() => {
    let male = 0;
    let female = 0;
    let voters = 0;
    for (const r of residents) {
      if (r.gender === 'Male') male += 1;
      else if (r.gender === 'Female') female += 1;
      if (r.is_voter) voters += 1;
    }
    return { total: residents.length, male, female, voters };
  }, [residents]);

  // Transfer Out handlers
  const handleOpenTransfer = (resident) => {
    setTransferTarget(resident);
    setTransferRemarks('');
    setTransferError('');
    setTransferDialogOpen(true);
  };

  const handleCloseTransfer = () => {
    setTransferDialogOpen(false);
    setTransferTarget(null);
    setTransferRemarks('');
    setTransferError('');
  };

  const handleConfirmTransfer = async () => {
    if (!transferRemarks.trim()) {
      setTransferError('Remarks are required before transferring out a resident.');
      return;
    }
    setTransferLoading(true);
    try {
      await transferOutResident(transferTarget.id, transferRemarks.trim());
      handleCloseTransfer();
      load();
    } catch (err) {
      console.error('Error transferring resident:', err);
      setTransferError(err?.response?.data?.message || 'Failed to transfer out resident.');
    } finally {
      setTransferLoading(false);
    }
  };

  // Restore handlers
  const handleOpenRestore = (resident) => {
    setRestoreTarget(resident);
    setRestoreError('');
    setRestoreDialogOpen(true);
  };

  const handleCloseRestore = () => {
    setRestoreDialogOpen(false);
    setRestoreTarget(null);
    setRestoreError('');
  };

  const handleConfirmRestore = async () => {
    setRestoreLoading(true);
    try {
      await restoreResident(restoreTarget.id);
      handleCloseRestore();
      load();
    } catch (err) {
      console.error('Error restoring resident:', err);
      setRestoreError(err?.response?.data?.message || 'Failed to restore resident.');
    } finally {
      setRestoreLoading(false);
    }
  };

  const handleViewDetails = async (resident) => {
    setSelectedResident(resident);
    setDetailOpen(true);
    setResidentComplaints([]);
    setComplaintsLoading(true);

    try {
      const response = await getResidentComplaints(resident.id);
      setResidentComplaints(response.data || []);
    } catch (err) {
      console.error('Error loading resident complaints:', err);
      setResidentComplaints([]);
    } finally {
      setComplaintsLoading(false);
    }
  };

  const handleCloseDetails = () => {
    setDetailOpen(false);
    setSelectedResident(null);
    setResidentComplaints([]);
  };

  const getComplaintStatusColor = (status) => {
    switch ((status || '').toLowerCase()) {
      case 'resolved': return 'success';
      case 'under investigation': return 'warning';
      case 'pending': return 'info';
      case 'dismissed': return 'default';
      default: return 'default';
    }
  };

  const getCivilStatusColor = (status) => {
    switch ((status || '').toLowerCase()) {
      case 'single': return 'info';
      case 'married': return 'success';
      case 'widowed': return 'warning';
      case 'separated': return 'error';
      case 'divorced': return 'error';
      default: return 'default';
    }
  };

  const getSpecialClassificationColor = (classification) => {
    switch ((classification || '').toLowerCase()) {
      case 'pwd': return 'warning';
      case 'senior citizen': return 'secondary';
      case 'solo parent': return 'info';
      case 'indigenous people': return 'success';
      default: return 'default';
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ width: '100%', flex: 1, minHeight: 'calc(100vh - 64px)', bgcolor: 'grey.50' }}>
      <Box sx={{ width: '100%', px: { xs: 2, sm: 3, md: 4 }, py: { xs: 2, sm: 3 }, boxSizing: 'border-box' }}>

        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' }, flexDirection: { xs: 'column', sm: 'row' }, mb: 3, gap: 2 }}>
          <Typography variant="h5" fontWeight="bold" color="primary" sx={{ fontSize: { xs: '1.45rem', sm: '1.75rem' } }}>
            {isInactiveView ? 'Inactive Residents' : 'Active Residents'}
          </Typography>
          {!isInactiveView && (
            <Button
              variant="contained"
              startIcon={<Add />}
              onClick={() => { setEditing(null); setOpenForm(true); }}
              sx={{ minWidth: { sm: 160 }, height: 44, width: { xs: '100%', sm: 'auto' }, flexShrink: 0 }}
            >
              ADD RESIDENT
            </Button>
          )}
        </Box>

        {isInactiveView && (
          <Alert severity="info" sx={{ mb: 3, borderRadius: 2 }}>
            These residents have been transferred out and are no longer active in this barangay.
          </Alert>
        )}

        {!isSuperAdmin() && (
          <Alert severity="info" icon={<Info />} sx={{ mb: 3, borderRadius: 2, alignItems: 'center' }}>
            <Typography variant="body2">
              <strong>Sub-Admin Access:</strong> You can view, add, and edit residents, but cannot search, filter,
              delete, or view statistics. Contact a Super Administrator for full access.
            </Typography>
          </Alert>
        )}

        {isSuperAdmin() && !isInactiveView && (
          <Paper elevation={1} sx={{ p: { xs: 2, sm: 3 }, mb: 3, bgcolor: 'white', borderRadius: 2, boxShadow: '0 2px 8px rgba(0,0,0,0.1)', width: '100%' }}>
            <Grid container spacing={2} alignItems="center">
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  fullWidth
                  placeholder="Search by name, ID, or address..."
                  variant="outlined"
                  size="small"
                  onChange={handleSearchChange}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start"><Search /></InputAdornment>
                    ),
                    endAdornment: searchTerm && (
                      <InputAdornment position="end">
                        <IconButton size="small" onClick={handleClearSearch} edge="end">
                          <Clear />
                        </IconButton>
                      </InputAdornment>
                    ),
                  }}
                  sx={{ '& .MuiOutlinedInput-root': { bgcolor: 'grey.50' } }}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 2 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Gender</InputLabel>
                  <Select value={genderFilter} label="Gender" onChange={(e) => setGenderFilter(e.target.value)}>
                    <MenuItem value="all">All Genders</MenuItem>
                    <MenuItem value="Male">
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Male sx={{ color: 'primary.main' }} /> Male
                      </Box>
                    </MenuItem>
                    <MenuItem value="Female">
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Female sx={{ color: 'secondary.main' }} /> Female
                      </Box>
                    </MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 2 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Voter Status</InputLabel>
                  <Select value={voterFilter} label="Voter Status" onChange={(e) => setVoterFilter(e.target.value)}>
                    <MenuItem value="all">All Residents</MenuItem>
                    <MenuItem value="voter">
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <HowToVote sx={{ color: 'success.main', fontSize: 18 }} />
                        <Typography>Voters Only</Typography>
                      </Box>
                    </MenuItem>
                    <MenuItem value="non-voter">Non-Voters Only</MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 2 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Special Classification</InputLabel>
                  <Select
                    value={specialClassFilter}
                    label="Special Classification"
                    onChange={(e) => setSpecialClassFilter(e.target.value)}
                  >
                    <MenuItem value="all">All Classifications</MenuItem>
                    {SPECIAL_CLASSIFICATIONS.map((classification) => (
                      <MenuItem key={classification} value={classification}>
                        <Chip
                          label={classification}
                          color={getSpecialClassificationColor(classification)}
                          size="small"
                          variant="outlined"
                        />
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 2 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Sort By</InputLabel>
                  <Select value={sortBy} label="Sort By" onChange={(e) => setSortBy(e.target.value)}>
                    <MenuItem value="name-asc">Name (A-Z)</MenuItem>
                    <MenuItem value="name-desc">Name (Z-A)</MenuItem>
                    <MenuItem value="age-asc">Age (Youngest First)</MenuItem>
                    <MenuItem value="age-desc">Age (Oldest First)</MenuItem>
                    <MenuItem value="id-asc">ID (Ascending)</MenuItem>
                    <MenuItem value="id-desc">ID (Descending)</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            {(searchTerm || genderFilter !== 'all' || voterFilter !== 'all' || specialClassFilter !== 'all') && (
              <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Typography variant="body2" color="text.secondary">Active filters:</Typography>
                {searchTerm && <Chip label={`Search: "${searchTerm}"`} size="small" onDelete={() => setSearchTerm('')} />}
                {genderFilter !== 'all' && (
                  <Chip label={`Gender: ${genderFilter}`} size="small" onDelete={() => setGenderFilter('all')} icon={genderFilter === 'Male' ? <Male /> : <Female />} color={genderFilter === 'Male' ? 'primary' : 'secondary'} />
                )}
                {voterFilter !== 'all' && (
                  <Chip label={`Voter: ${voterFilter === 'voter' ? 'Yes' : 'No'}`} size="small" onDelete={() => setVoterFilter('all')} icon={voterFilter === 'voter' ? <HowToVote /> : undefined} color={voterFilter === 'voter' ? 'success' : 'default'} />
                )}
                {specialClassFilter !== 'all' && (
                  <Chip label={`Classification: ${specialClassFilter}`} size="small" onDelete={() => setSpecialClassFilter('all')} color={getSpecialClassificationColor(specialClassFilter)} />
                )}
              </Box>
            )}
          </Paper>
        )}

        {superAdmin && !isInactiveView && (
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card sx={{ height: '100%', bgcolor: 'primary.main', color: 'white', boxShadow: 2 }}>
                <CardContent>
                  <Typography variant="h3" fontWeight="bold" sx={{ fontSize: { xs: '2rem', sm: '2.5rem' } }}>{residentCounts.total}</Typography>
                  <Typography variant="subtitle1" fontWeight="medium">Total Residents</Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card sx={{ height: '100%', bgcolor: 'secondary.main', color: 'white', boxShadow: 2 }}>
                <CardContent>
                  <Typography variant="h3" fontWeight="bold" sx={{ fontSize: { xs: '2rem', sm: '2.5rem' } }}>{residentCounts.male}</Typography>
                  <Typography variant="subtitle1" fontWeight="medium">Male Residents</Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card sx={{ height: '100%', bgcolor: 'success.main', color: 'white', boxShadow: 2 }}>
                <CardContent>
                  <Typography variant="h3" fontWeight="bold" sx={{ fontSize: { xs: '2rem', sm: '2.5rem' } }}>{residentCounts.female}</Typography>
                  <Typography variant="subtitle1" fontWeight="medium">Female Residents</Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card sx={{ height: '100%', bgcolor: 'warning.main', color: 'white', boxShadow: 2 }}>
                <CardContent>
                  <Typography variant="h3" fontWeight="bold" sx={{ fontSize: { xs: '2rem', sm: '2.5rem' } }}>{residentCounts.voters}</Typography>
                  <Typography variant="subtitle1" fontWeight="medium">Registered Voters</Typography>
                  <Typography variant="body2" sx={{ opacity: 0.9 }}>
                    {residentCounts.total > 0
                      ? ((residentCounts.voters / residentCounts.total) * 100).toFixed(1)
                      : 0}% of residents
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        )}

        <Paper elevation={1} sx={{ overflow: 'hidden', bgcolor: 'white', borderRadius: 2, boxShadow: '0 2px 8px rgba(0,0,0,0.1)', width: '100%' }}>
          <TableContainer sx={{ overflowX: 'auto', width: '100%' }}>
          <Table sx={{ width: '100%', minWidth: isSuperAdmin() ? 980 : 560 }}>
            <TableHead sx={{ bgcolor: 'primary.main' }}>
              <TableRow>
                <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '5%', px: 1.5, fontSize: '0.925rem' }}>ID</TableCell>
                <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '8%', px: 1.5, fontSize: '0.925rem' }}>Photo</TableCell>
                <TableCell sx={{ color: 'white', fontWeight: 'bold', width: isSuperAdmin() ? '15%' : '25%', px: 1.5, fontSize: '0.925rem' }}>Name</TableCell>
                <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '8%', px: 1.5, fontSize: '0.925rem' }}>Gender</TableCell>
                <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '13%', px: 1.5, fontSize: '0.925rem' }}>Special Classification</TableCell>
                <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '11%', px: 1.5, fontSize: '0.925rem', textAlign: 'center' }}>Years of Residency</TableCell>
                {isSuperAdmin() && (
                  <>
                    <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '20%', px: 1.5, fontSize: '0.925rem' }}>Address</TableCell>
                    <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '12%', px: 1.5, fontSize: '0.925rem' }}>Civil Status</TableCell>
                    <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '12%', px: 1.5, fontSize: '0.925rem', textAlign: 'center' }}>Voter Status</TableCell>
                    {isInactiveView && (
                      <>
                        <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '12%', px: 1.5, fontSize: '0.925rem' }}>Transferred</TableCell>
                        <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '15%', px: 1.5, fontSize: '0.925rem' }}>Remarks</TableCell>
                      </>
                    )}
                  </>
                )}
                <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '12%', px: 1.5, fontSize: '0.925rem', textAlign: 'center' }}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredResidents.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={isSuperAdmin() ? (isInactiveView ? 12 : 10) : 7} align="center" sx={{ py: 12 }}>
                    <Person sx={{ fontSize: 80, color: 'text.secondary', mb: 2, opacity: 0.5 }} />
                    <Typography variant="h5" color="text.secondary" gutterBottom>
                      {residents.length === 0
                        ? (isInactiveView ? 'No Inactive Residents' : 'No Residents Found')
                        : 'No Matching Residents'}
                    </Typography>
                    <Typography variant="body1" color="text.secondary" sx={{ mb: 4, maxWidth: 400, mx: 'auto' }}>
                      {residents.length === 0
                        ? (isInactiveView
                          ? 'Transferred residents will appear here once they are moved out of the active list.'
                          : 'Get started by adding your first resident to the system')
                        : "Try adjusting your search or filters to find what you're looking for"}
                    </Typography>
                    {residents.length === 0 && !isInactiveView ? (
                      <Button variant="contained" size="large" startIcon={<Add />} onClick={() => { setEditing(null); setOpenForm(true); }} sx={{ px: 4 }}>
                        Add First Resident
                      </Button>
                    ) : isSuperAdmin() ? (
                      <Button variant="outlined" size="large" onClick={() => { setSearchTerm(''); setGenderFilter('all'); setVoterFilter('all'); setSpecialClassFilter('all'); setSortBy('name-asc'); }} sx={{ px: 4 }}>
                        Clear All Filters
                      </Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              ) : (
                paginatedResidents.map((resident) => (
                  <TableRow
                    key={resident.id}
                    hover
                    sx={{ cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' }, transition: 'background-color 0.2s' }}
                    onClick={() => handleViewDetails(resident)}
                  >
                    <TableCell sx={{ px: 1.5 }}>
                      <Typography variant="body2" fontWeight="bold" color="primary" sx={{ fontSize: '0.95rem' }}>
                        #{resident.id}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ px: 1.5 }}>
                      <Avatar
                        src={!imageErrors[resident.id] && resident.photo ? resident.photo : null}
                        alt={`${resident.first_name} ${resident.last_name}`}
                        imgProps={{ loading: 'lazy', decoding: 'async' }}
                        sx={{ width: 42, height: 42, border: '1px solid', borderColor: 'primary.light', bgcolor: 'primary.50' }}
                        onError={() => handleImageError(resident.id)}
                      >
                        <Person sx={{ fontSize: '1.25rem' }} />
                      </Avatar>
                    </TableCell>
                    <TableCell sx={{ px: 1.5 }}>
                      <Box>
                        <Typography variant="subtitle1" fontWeight="bold" sx={{ fontSize: '0.975rem', lineHeight: 1.3 }}>
                          {resident.first_name} {resident.middle_name || ''} {resident.last_name}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.85rem' }}>
                          {resident.dob ? new Date(resident.dob).toLocaleDateString() : 'No DOB'}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell sx={{ px: 1.5 }}>
                      <Chip
                        label={resident.gender || 'Not specified'}
                        color={resident.gender === 'Male' ? 'primary' : resident.gender === 'Female' ? 'secondary' : 'default'}
                        size="small"
                        variant="outlined"
                        sx={{ fontSize: '0.85rem', height: 28 }}
                      />
                    </TableCell>
                    <TableCell sx={{ px: 1.5 }}>
                      {resident.special_classification ? (
                        <Chip
                          label={resident.special_classification}
                          color={getSpecialClassificationColor(resident.special_classification)}
                          size="small"
                          variant="filled"
                          sx={{ fontSize: '0.85rem', height: 28, fontWeight: 600 }}
                        />
                      ) : (
                        <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.875rem' }}>
                          None
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell sx={{ px: 1.5, textAlign: 'center' }}>
                      {resident.year_of_residency ? (
                        <Box>
                          <Typography variant="body2" fontWeight="bold" color="primary.main" sx={{ fontSize: '0.9rem' }}>
                            {formatYearsOfResidency(resident.year_of_residency)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            Since {resident.year_of_residency}
                          </Typography>
                        </Box>
                      ) : (
                        <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.875rem' }}>
                          N/A
                        </Typography>
                      )}
                    </TableCell>
                    {isSuperAdmin() && (
                      <>
                        <TableCell sx={{ px: 1.5 }}>
                          <Typography variant="body2" sx={{ fontSize: '0.925rem', lineHeight: 1.35 }}>
                            {resident.address || 'No address'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ px: 1.5 }}>
                          <Chip
                            label={resident.civil_status || 'Not specified'}
                            color={getCivilStatusColor(resident.civil_status)}
                            size="small"
                            variant="outlined"
                            sx={{ fontSize: '0.85rem', height: 28, textTransform: 'capitalize' }}
                          />
                        </TableCell>
                        <TableCell sx={{ px: 1.5, textAlign: 'center' }}>
                          {resident.is_voter ? (
                            <Chip
                              icon={<HowToVote sx={{ fontSize: 16 }} />}
                              label="Voter"
                              color="success"
                              size="small"
                              variant="filled"
                              sx={{ fontSize: '0.85rem', height: 28, fontWeight: 'bold', boxShadow: '0 2px 4px rgba(76, 175, 80, 0.3)' }}
                            />
                          ) : (
                            <Chip label="Non-Voter" color="default" size="small" variant="outlined" sx={{ fontSize: '0.85rem', height: 28 }} />
                          )}
                        </TableCell>
                        {isInactiveView && (
                          <>
                            <TableCell sx={{ px: 1.5 }}>
                              <Typography variant="body2" sx={{ fontSize: '0.875rem' }}>
                                {resident.transferred_at
                                  ? new Date(resident.transferred_at).toLocaleDateString()
                                  : 'N/A'}
                              </Typography>
                            </TableCell>
                            <TableCell sx={{ px: 1.5 }}>
                              <Typography variant="body2" sx={{ fontSize: '0.875rem' }}>
                                {resident.transfer_remarks || 'No remarks'}
                              </Typography>
                            </TableCell>
                          </>
                        )}
                      </>
                    )}
                    <TableCell sx={{ px: 1 }}>
                      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                        <IconButton
                          color="primary"
                          onClick={(e) => { e.stopPropagation(); handleViewDetails(resident); }}
                          size="small"
                          sx={{ bgcolor: 'primary.50', '&:hover': { bgcolor: 'primary.100' }, padding: '6px' }}
                        >
                          <Person sx={{ fontSize: '1.1rem' }} />
                        </IconButton>
                        <IconButton
                          color="warning"
                          onClick={(e) => { e.stopPropagation(); setEditing(resident); setOpenForm(true); }}
                          size="small"
                          sx={{ bgcolor: 'warning.50', '&:hover': { bgcolor: 'warning.100' }, padding: '6px' }}
                        >
                          <Edit sx={{ fontSize: '1.1rem' }} />
                        </IconButton>
                        {isSuperAdmin() && !isInactiveView && (
                          <IconButton
                            color="error"
                            onClick={(e) => { e.stopPropagation(); handleOpenTransfer(resident); }}
                            size="small"
                            title="Transfer Out"
                            sx={{ bgcolor: 'error.50', '&:hover': { bgcolor: 'error.100' }, padding: '6px' }}
                          >
                            <TransferWithinAStation sx={{ fontSize: '1.1rem' }} />
                          </IconButton>
                        )}
                        {isSuperAdmin() && isInactiveView && (
                          <IconButton
                            color="success"
                            onClick={(e) => { e.stopPropagation(); handleOpenRestore(resident); }}
                            size="small"
                            title="Restore"
                            sx={{ bgcolor: 'success.50', '&:hover': { bgcolor: 'success.100' }, padding: '6px' }}
                          >
                            <RestoreFromTrash sx={{ fontSize: '1.1rem' }} />
                          </IconButton>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          </TableContainer>
          {filteredResidents.length > 0 && (
            <TablePagination
              component="div"
              count={filteredResidents.length}
              page={page}
              onPageChange={(_, newPage) => setPage(newPage)}
              rowsPerPage={rowsPerPage}
              onRowsPerPageChange={(e) => {
                setRowsPerPage(parseInt(e.target.value, 10));
                setPage(0);
              }}
              rowsPerPageOptions={[10, 15, 25, 50]}
            />
          )}
        </Paper>

        {/* Transfer Out Dialog */}
        <Dialog
          open={transferDialogOpen}
          onClose={handleCloseTransfer}
          maxWidth="sm"
          fullWidth
          PaperProps={{ sx: { borderRadius: 2 } }}
        >
          <DialogTitle sx={{ bgcolor: 'error.main', color: 'white', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 1 }}>
            <TransferWithinAStation />
            Transfer Out Resident
          </DialogTitle>
          <DialogContent sx={{ pt: 3 }}>
            {transferTarget && (
              <Box>
                <Alert severity="warning" sx={{ mb: 3 }}>
                  You are about to transfer out <strong>{transferTarget.first_name} {transferTarget.middle_name || ''} {transferTarget.last_name}</strong> (ID #{transferTarget.id}). This action will mark the resident as transferred and remove them from the active list.
                </Alert>
                {transferError && (
                  <Alert severity="error" sx={{ mb: 2 }}>{transferError}</Alert>
                )}
                <TextField
                  label="Remarks / Reason for Transfer"
                  placeholder="e.g. Moved to another barangay, relocated to another city..."
                  multiline
                  rows={4}
                  fullWidth
                  required
                  value={transferRemarks}
                  onChange={(e) => setTransferRemarks(e.target.value)}
                  error={!!transferError && !transferRemarks.trim()}
                  helperText="Required. Provide a reason or destination for this transfer."
                  sx={{ mt: 1 }}
                />
              </Box>
            )}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
            <Button onClick={handleCloseTransfer} disabled={transferLoading} variant="outlined">
              Cancel
            </Button>
            <Button
              onClick={handleConfirmTransfer}
              disabled={transferLoading}
              variant="contained"
              color="error"
              startIcon={transferLoading ? <CircularProgress size={18} color="inherit" /> : <TransferWithinAStation />}
            >
              {transferLoading ? 'Processing...' : 'Confirm Transfer Out'}
            </Button>
          </DialogActions>
        </Dialog>

        <ResidentForm
          open={openForm}
          resident={editing}
          onClose={() => { setOpenForm(false); load(); }}
        />

        {/* Restore Dialog */}
        <Dialog
          open={restoreDialogOpen}
          onClose={handleCloseRestore}
          maxWidth="sm"
          fullWidth
          PaperProps={{ sx: { borderRadius: 2 } }}
        >
          <DialogTitle sx={{ bgcolor: 'success.main', color: 'white', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 1 }}>
            <RestoreFromTrash />
            Restore Resident
          </DialogTitle>
          <DialogContent sx={{ pt: 3 }}>
            {restoreTarget && (
              <Box>
                <Alert severity="info" sx={{ mb: 2 }}>
                  You are about to restore <strong>{restoreTarget.first_name} {restoreTarget.middle_name || ''} {restoreTarget.last_name}</strong> (ID #{restoreTarget.id}) back to the active residents list.
                </Alert>
                {restoreError && (
                  <Alert severity="error" sx={{ mb: 2 }}>{restoreError}</Alert>
                )}
              </Box>
            )}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
            <Button onClick={handleCloseRestore} disabled={restoreLoading} variant="outlined">
              Cancel
            </Button>
            <Button
              onClick={handleConfirmRestore}
              disabled={restoreLoading}
              variant="contained"
              color="success"
              startIcon={restoreLoading ? <CircularProgress size={18} color="inherit" /> : <RestoreFromTrash />}
            >
              {restoreLoading ? 'Restoring...' : 'Confirm Restore'}
            </Button>
          </DialogActions>
        </Dialog>

        {/* Resident Detail Dialog */}
        <Dialog open={detailOpen} onClose={handleCloseDetails} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 2 } }}>
          <DialogTitle sx={{ bgcolor: 'primary.main', color: 'white', fontWeight: 'bold' }}>
            Resident Details
          </DialogTitle>
          <DialogContent sx={{ p: { xs: 2, sm: 3, md: 4 } }}>
            {selectedResident && (
              <Box sx={{ py: 1 }}>
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    alignItems: { xs: 'center', sm: 'center' },
                    textAlign: { xs: 'center', sm: 'left' },
                    gap: { xs: 2, sm: 3 },
                    mb: 3,
                  }}
                >
                  <Avatar
                    src={selectedResident.photo}
                    sx={{ width: { xs: 84, sm: 100 }, height: { xs: 84, sm: 100 }, border: '3px solid', borderColor: isSuperAdmin() && selectedResident.is_voter ? 'success.main' : 'primary.main' }}
                  >
                    <Person sx={{ fontSize: 50 }} />
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0, width: '100%' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: { xs: 'center', sm: 'space-between' }, flexWrap: 'wrap', gap: 1 }}>
                      <Typography variant="h4" gutterBottom fontWeight="bold" sx={{ fontSize: { xs: '1.35rem', sm: '1.75rem', md: '2rem' }, wordBreak: 'break-word' }}>
                        {selectedResident.first_name} {selectedResident.middle_name || ''} {selectedResident.last_name}
                      </Typography>
                      {isSuperAdmin() && selectedResident.is_voter && (
                        <Chip icon={<HowToVote />} label="REGISTERED VOTER" color="success" sx={{ fontWeight: 'bold', fontSize: '0.8rem', px: 1, py: 0.5, boxShadow: '0 2px 8px rgba(76, 175, 80, 0.3)' }} />
                      )}
                    </Box>
                    <Typography variant="subtitle1" color="text.secondary">Resident ID: #{selectedResident.id}</Typography>
                  </Box>
                </Box>
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>Date of Birth</Typography>
                    <Typography variant="body1" gutterBottom fontWeight="medium">
                      {selectedResident.dob ? new Date(selectedResident.dob).toLocaleDateString() : 'Not specified'}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>Gender</Typography>
                    <Typography variant="body1" gutterBottom fontWeight="medium">{selectedResident.gender || 'Not specified'}</Typography>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>Special Classification</Typography>
                    <Typography variant="body1" gutterBottom fontWeight="medium">{selectedResident.special_classification || 'None'}</Typography>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>Years of Residency</Typography>
                    <Typography variant="body1" gutterBottom fontWeight="medium">
                      {selectedResident.year_of_residency
                        ? `${formatYearsOfResidency(selectedResident.year_of_residency)} (Since ${selectedResident.year_of_residency})`
                        : 'Not specified'}
                    </Typography>
                  </Grid>
                  {isSuperAdmin() && (
                    <>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <Typography variant="subtitle2" color="text.secondary" gutterBottom>Civil Status</Typography>
                        <Typography variant="body1" gutterBottom fontWeight="medium">{selectedResident.civil_status || 'Not specified'}</Typography>
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <Typography variant="subtitle2" color="text.secondary" gutterBottom>Place of Birth</Typography>
                        <Typography variant="body1" gutterBottom fontWeight="medium">{selectedResident.place_of_birth || 'Not specified'}</Typography>
                      </Grid>
                      <Grid size={{ xs: 12 }}>
                        <Typography variant="subtitle2" color="text.secondary" gutterBottom>Address</Typography>
                        <Typography variant="body1" gutterBottom fontWeight="medium">{selectedResident.address || 'Not specified'}</Typography>
                      </Grid>
                      {isInactiveView && (
                        <>
                          <Grid size={{ xs: 12, sm: 6 }}>
                            <Typography variant="subtitle2" color="text.secondary" gutterBottom>Transferred Date</Typography>
                            <Typography variant="body1" gutterBottom fontWeight="medium">
                              {selectedResident.transferred_at
                                ? new Date(selectedResident.transferred_at).toLocaleString()
                                : 'Not specified'}
                            </Typography>
                          </Grid>
                          <Grid size={{ xs: 12 }}>
                            <Typography variant="subtitle2" color="text.secondary" gutterBottom>Transfer Remarks</Typography>
                            <Typography variant="body1" gutterBottom fontWeight="medium">
                              {selectedResident.transfer_remarks || 'Not specified'}
                            </Typography>
                          </Grid>
                        </>
                      )}
                      <Grid size={{ xs: 12 }}>
                        <Typography variant="subtitle2" color="text.secondary" gutterBottom>Voter Status</Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                          <FormControlLabel
                            control={<Switch checked={selectedResident.is_voter || false} color="success" disabled />}
                            label={selectedResident.is_voter ? 'Registered Voter' : 'Not a Registered Voter'}
                          />
                          {selectedResident.is_voter && (
                            <Typography variant="body2" color="success.main" sx={{ fontStyle: 'italic' }}>
                              This resident is eligible to vote in elections
                            </Typography>
                          )}
                        </Box>
                      </Grid>
                    </>
                  )}
                  {isSuperAdmin() && (
                    <Grid size={{ xs: 12 }}>
                      <Box sx={{ mt: 2, pt: 3, borderTop: '1px solid', borderColor: 'divider' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                          <Gavel color="primary" />
                          <Typography variant="h6" fontWeight="bold">
                            Complaint Records
                          </Typography>
                        </Box>

                        {complaintsLoading ? (
                          <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
                            <CircularProgress size={28} />
                          </Box>
                        ) : residentComplaints.length === 0 ? (
                          <Alert severity="info" sx={{ borderRadius: 2 }}>
                            No complaint records linked to this resident.
                          </Alert>
                        ) : (
                          <TableContainer sx={{ overflowX: 'auto' }}>
                          <Table size="small" sx={{ minWidth: 640 }}>
                            <TableHead>
                              <TableRow sx={{ bgcolor: 'grey.100' }}>
                                <TableCell sx={{ fontWeight: 'bold' }}>Complaint ID</TableCell>
                                <TableCell sx={{ fontWeight: 'bold' }}>Date Filed</TableCell>
                                <TableCell sx={{ fontWeight: 'bold' }}>Role</TableCell>
                                <TableCell sx={{ fontWeight: 'bold' }}>Type</TableCell>
                                <TableCell sx={{ fontWeight: 'bold' }}>Status</TableCell>
                                <TableCell sx={{ fontWeight: 'bold' }}>Other Party</TableCell>
                                <TableCell sx={{ fontWeight: 'bold' }}>Details</TableCell>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {residentComplaints.map((complaint) => (
                                <TableRow key={complaint.id} hover>
                                  <TableCell>{complaint.complaint_id}</TableCell>
                                  <TableCell>
                                    {complaint.date_filed
                                      ? new Date(complaint.date_filed).toLocaleDateString()
                                      : 'N/A'}
                                  </TableCell>
                                  <TableCell>
                                    <Chip
                                      size="small"
                                      label={complaint.role === 'respondent' ? 'Complained About' : 'Complainant'}
                                      color={complaint.role === 'respondent' ? 'error' : 'primary'}
                                      variant="outlined"
                                    />
                                  </TableCell>
                                  <TableCell>{complaint.complaint_type}</TableCell>
                                  <TableCell>
                                    <Chip
                                      size="small"
                                      label={complaint.status}
                                      color={getComplaintStatusColor(complaint.status)}
                                    />
                                  </TableCell>
                                  <TableCell>
                                    {complaint.role === 'respondent'
                                      ? complaint.complainant_name
                                      : complaint.respondent_name}
                                  </TableCell>
                                  <TableCell sx={{ maxWidth: 240 }}>
                                    <Typography variant="body2" noWrap title={complaint.incident_details || 'No details'}>
                                      {complaint.incident_details || 'No details provided'}
                                    </Typography>
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                          </TableContainer>
                        )}
                      </Box>
                    </Grid>
                  )}
                </Grid>
              </Box>
            )}
          </DialogContent>
        </Dialog>

      </Box>
    </Box>
  );
}
