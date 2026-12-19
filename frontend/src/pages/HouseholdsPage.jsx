import React, { useEffect, useState, useRef } from 'react';
import {
  Container,
  Typography,
  Button,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  Box,
  Paper,
  Snackbar,
  Alert,
  Chip,
  TextField,
  InputAdornment,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Grid,
  Stack,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Avatar,
  DialogActions
} from '@mui/material';
import { Edit, Delete, Add, Search, Clear, FilterList, Home, People, LocationOn, Phone, Info, Person } from '@mui/icons-material';
import { getHouseholds, createHousehold, updateHousehold, deleteHousehold } from '../api/householdsApi';
import HouseholdForm from '../components/HouseholdForm';
import { useAuth } from '../components/AuthContext';

// Custom debounce hook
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

export default function HouseholdsPage() {
  const { isSuperAdmin } = useAuth();
  const [households, setHouseholds] = useState([]);
  const [filteredHouseholds, setFilteredHouseholds] = useState([]);
  const [editingHousehold, setEditingHousehold] = useState(null);
  const [openForm, setOpenForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  // Members list dialog - shows family members for a household on demand
  const [membersDialog, setMembersDialog] = useState({ open: false, household: null });

  // Search and filter states - ONLY for Super Admin
  const [searchTerm, setSearchTerm] = useState('');
  const [streetFilter, setStreetFilter] = useState('all');
  const [memberFilter, setMemberFilter] = useState('all');
  const [sortBy, setSortBy] = useState('id-asc');

  const showSnackbar = (message, severity = 'success') => {
    setSnackbar({ open: true, message, severity });
  };

  const normalizeMember = (item) => {
    if (!item) return null;
    if (typeof item === 'object') {
      const name = String(item.name || '').trim();
      if (!name) return null;
      const age = item.age !== undefined && item.age !== null && String(item.age).trim() !== ''
        ? Number(item.age)
        : null;
      return { name, age: age !== null && !Number.isNaN(age) ? age : null };
    }
    const name = String(item).trim();
    return name ? { name, age: null } : null;
  };

  const getHouseholdMembers = (household) => {
    const raw = household.household_member;
    if (Array.isArray(raw)) return raw.map(normalizeMember).filter(Boolean);
    if (!raw) {
      if (household.head_of_family) return [{ name: household.head_of_family, age: null }];
      return [];
    }
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(normalizeMember).filter(Boolean);
    } catch {
      // Legacy free-text format
    }
    return String(raw)
      .split(/[\n,]+/)
      .map(normalizeMember)
      .filter(Boolean);
  };

  const handleOpenMembers = (household) => {
    setMembersDialog({ open: true, household });
  };

  const handleCloseMembers = () => {
    setMembersDialog({ open: false, household: null });
  };

  const loadHouseholds = async () => {
    try {
      setLoading(true);
      const response = await getHouseholds();
      const householdsData = response.data || response; // Adjust based on your API response structure
      setHouseholds(householdsData || []);
      // Sub-Admins see all households without filtering
      setFilteredHouseholds(householdsData || []);
    } catch (err) {
      console.error('Error loading households:', err);
      showSnackbar('Failed to load households', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHouseholds();
  }, []);

  // Debounced search handler - ONLY for Super Admin
  const debouncedSearch = useDebounce((value) => {
    setSearchTerm(value);
  }, 300);

  const handleSearchChange = (event) => {
    if (isSuperAdmin()) {
      debouncedSearch(event.target.value);
    }
  };

  const handleClearSearch = () => {
    if (isSuperAdmin()) {
      setSearchTerm('');
    }
  };

  // Filter households based on search term and filters - ONLY for Super Admin
  useEffect(() => {
    let results = [...households];

    // Only apply filters if user is Super Admin
    if (isSuperAdmin()) {
      // Apply search term filter
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        results = results.filter(household => 
          (household.household_id?.toString().toLowerCase().includes(term)) ||
          (household.household_no?.toString().toLowerCase().includes(term)) ||
          (household.house_number?.toLowerCase().includes(term)) ||
          (household.street_name?.toLowerCase().includes(term)) ||
          (household.household_representative?.toLowerCase().includes(term)) ||
          (household.household_surname?.toLowerCase().includes(term)) ||
          (household.year_of_residency?.toString().includes(term)) ||
          (formatYearsOfResidency(household.year_of_residency)?.toLowerCase().includes(term)) ||
          getHouseholdMembers(household).some(m => m.name.toLowerCase().includes(term)) ||
          (household.head_of_family?.toLowerCase().includes(term)) ||
          (household.contact_number?.includes(term)) ||
          (household.address?.toLowerCase().includes(term))
        );
      }

      // Apply street filter
      if (streetFilter !== 'all') {
        results = results.filter(household => 
          household.street_name?.toLowerCase() === streetFilter.toLowerCase() ||
          household.address?.toLowerCase().includes(streetFilter.toLowerCase())
        );
      }

      // Apply member count filter
      if (memberFilter !== 'all') {
        const members = parseInt(memberFilter);
        if (members === 1) {
          results = results.filter(household => 
            (household.total_family_member || household.total_members || 0) === 1
          );
        } else if (members === 5) {
          results = results.filter(household => 
            (household.total_family_member || household.total_members || 0) <= 5
          );
        } else if (members === 10) {
          results = results.filter(household => 
            (household.total_family_member || household.total_members || 0) <= 10
          );
        } else if (members === 20) {
          results = results.filter(household => 
            (household.total_family_member || household.total_members || 0) <= 20
          );
        } else if (members === 21) {
          results = results.filter(household => 
            (household.total_family_member || household.total_members || 0) > 20
          );
        }
      }

      // Apply sorting
      results.sort((a, b) => {
        const aMembers = a.total_family_member || a.total_members || 0;
        const bMembers = b.total_family_member || b.total_members || 0;
        const aName = a.household_representative || a.household_surname || getHouseholdMembers(a)[0]?.name || a.head_of_family || '';
        const bName = b.household_representative || b.household_surname || getHouseholdMembers(b)[0]?.name || b.head_of_family || '';

        switch (sortBy) {
          case 'id-asc':
            return (a.household_id || a.id || 0) - (b.household_id || b.id || 0);
          case 'id-desc':
            return (b.household_id || b.id || 0) - (a.household_id || a.id || 0);
          case 'name-asc':
            return aName.localeCompare(bName);
          case 'name-desc':
            return bName.localeCompare(aName);
          case 'members-asc':
            return aMembers - bMembers;
          case 'members-desc':
            return bMembers - aMembers;
          case 'street-asc':
            return (a.street_name || '').localeCompare(b.street_name || '');
          case 'street-desc':
            return (b.street_name || '').localeCompare(a.street_name || '');
          default:
            return 0;
        }
      });
    } else {
      // Sub-Admins see all households in simple order by ID
      results.sort((a, b) => 
        (a.household_id || a.id || 0) - (b.household_id || b.id || 0)
      );
    }

    setFilteredHouseholds(results);
  }, [households, searchTerm, streetFilter, memberFilter, sortBy, isSuperAdmin]);

  const handleAdd = () => {
    setEditingHousehold(null);
    setOpenForm(true);
  };

  const handleEdit = (household) => {
    // Transform household data for the form
    const formData = {
      id: household.id,
      household_id: household.household_id || household.household_no,
      house_number: household.house_number || '',
      street_name: household.street_name || '',
      household_representative: household.household_representative || household.head_of_family || '',
      household_surname: household.household_surname || '',
      year_of_residency: household.year_of_residency ?? '',
      total_family_member: household.total_family_member || household.total_members || getHouseholdMembers(household).length,
      household_member: getHouseholdMembers(household)
    };
    setEditingHousehold(formData);
    setOpenForm(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this household?')) return;
    
    try {
      await deleteHousehold(id);
      showSnackbar('Household deleted successfully');
      loadHouseholds();
    } catch (err) {
      console.error('Error deleting household:', err);
      showSnackbar('Failed to delete household', 'error');
    }
  };

  const handleFormSubmit = async (formData) => {
    try {
      setFormLoading(true);
      
      if (editingHousehold) {
        // Update existing household
        await updateHousehold(editingHousehold.id, formData);
        showSnackbar('Household updated successfully');
      } else {
        // Create new household
        await createHousehold(formData);
        showSnackbar('Household added successfully');
      }
      
      setOpenForm(false);
      setEditingHousehold(null);
      loadHouseholds(); // Reload the list
    } catch (err) {
      console.error('Error saving household:', err);
      const errorMessage = err.response?.data?.message || 'Failed to save household';
      showSnackbar(errorMessage, 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleFormClose = () => {
    setOpenForm(false);
    setEditingHousehold(null);
  };

  // Get unique street names for filter - ONLY for Super Admin
  const getUniqueStreets = () => {
    const streets = households
      .map(h => h.street_name)
      .filter(Boolean)
      .filter((value, index, self) => self.indexOf(value) === index);
    return ['all', ...streets];
  };

  const formatYearsOfResidency = (startYear) => {
    if (!startYear) return null;
    const year = Number(startYear);
    if (Number.isNaN(year) || year < 1900) return null;
    const years = new Date().getFullYear() - year;
    if (years <= 0) return 'Less than 1 year';
    return years === 1 ? '1 year' : `${years} years`;
  };

  // Helper function to extract address components
  const parseAddress = (address) => {
    if (!address) return { houseNumber: '', street: '' };
    const parts = address.split(' ');
    return {
      houseNumber: parts[0] || '',
      street: parts.slice(1).join(' ') || ''
    };
  };

  // Number styling
  const numberStyle = {
    color: '#1976d2',
    fontWeight: 'bold',
    fontSize: '1rem'
  };

  return (
    <Box sx={{ width: '100%', flex: 1, minHeight: 'calc(100vh - 64px)', py: { xs: 2, sm: 3 }, px: { xs: 2, sm: 3, md: 4 } }}>
      {/* Header */}
      <Box sx={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: { xs: 'stretch', sm: 'center' },
        flexDirection: { xs: 'column', sm: 'row' },
        mb: 3,
        gap: 2
      }}>
        <Typography variant="h5" component="h1" fontWeight="bold" color="primary" sx={{ fontSize: { xs: '1.45rem', sm: '1.75rem' } }}>
          Household Management
        </Typography>

        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={handleAdd}
          sx={{ minWidth: { sm: 160 }, height: 44, width: { xs: '100%', sm: 'auto' } }}
        >
          ADD HOUSEHOLD
        </Button>
      </Box>

      {/* Information Alert for Sub-Admins */}
      {!isSuperAdmin() && (
        <Alert 
          severity="info" 
          icon={<Info />}
          sx={{ 
            mb: 3,
            borderRadius: 2,
            alignItems: 'center'
          }}
        >
          <Typography variant="body2">
            <strong>Sub-Admin Access:</strong> You can view, add, and edit households, but cannot search, filter, 
            delete, or sort. Contact a Super Administrator for full access.
          </Typography>
        </Alert>
      )}

      {/* Search and Filter Navigation Bar - ONLY for Super Admin */}
      {isSuperAdmin() && (
        <Paper 
          elevation={2} 
          sx={{ 
            p: { xs: 2, sm: 3 },
            mb: 3,
            bgcolor: 'white',
            borderRadius: 2,
            width: '100%'
          }}
        >
          <Grid container spacing={2} alignItems="center">
            {/* Search Input */}
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                fullWidth
                placeholder="Search by ID, house number, street, representative, surname, or member..."
                variant="outlined"
                size="small"
                onChange={handleSearchChange}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search />
                    </InputAdornment>
                  ),
                  endAdornment: searchTerm && (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        onClick={handleClearSearch}
                        edge="end"
                      >
                        <Clear />
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    bgcolor: 'grey.50',
                  }
                }}
              />
            </Grid>

            {/* Street Filter */}
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <FormControl fullWidth size="small">
                <InputLabel>Street</InputLabel>
                <Select
                  value={streetFilter}
                  label="Street"
                  onChange={(e) => setStreetFilter(e.target.value)}
                >
                  <MenuItem value="all">All Streets</MenuItem>
                  {getUniqueStreets()
                    .filter(street => street !== 'all')
                    .map((street) => (
                      <MenuItem key={street} value={street}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <LocationOn sx={{ fontSize: 16, color: 'primary.main' }} />
                          {street}
                        </Box>
                      </MenuItem>
                    ))}
                </Select>
              </FormControl>
            </Grid>

            {/* Member Count Filter */}
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <FormControl fullWidth size="small">
                <InputLabel>Family Size</InputLabel>
                <Select
                  value={memberFilter}
                  label="Family Size"
                  onChange={(e) => setMemberFilter(e.target.value)}
                >
                  <MenuItem value="all">All Sizes</MenuItem>
                  <MenuItem value="1">Single Person</MenuItem>
                  <MenuItem value="5">Small (1-5 members)</MenuItem>
                  <MenuItem value="10">Medium (6-10 members)</MenuItem>
                  <MenuItem value="20">Large (11-20 members)</MenuItem>
                  <MenuItem value="21">Very Large (20+ members)</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>

          {/* Active Filters Display - Super Admin only */}
          {(searchTerm || streetFilter !== 'all' || memberFilter !== 'all') && (
            <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Typography variant="body2" color="text.secondary">
                Active filters:
              </Typography>
              {searchTerm && (
                <Chip
                  label={`Search: "${searchTerm}"`}
                  size="small"
                  onDelete={() => setSearchTerm('')}
                />
              )}
              {streetFilter !== 'all' && (
                <Chip
                  label={`Street: ${streetFilter}`}
                  size="small"
                  onDelete={() => setStreetFilter('all')}
                  icon={<LocationOn />}
                  color="primary"
                />
              )}
              {memberFilter !== 'all' && (
                <Chip
                  label={`Family Size: ${memberFilter === '1' ? 'Single' : memberFilter === '5' ? 'Small (1-5)' : memberFilter === '10' ? 'Medium (6-10)' : memberFilter === '20' ? 'Large (11-20)' : 'Very Large (20+)'}`}
                  size="small"
                  onDelete={() => setMemberFilter('all')}
                  icon={<People />}
                  color="secondary"
                />
              )}
            </Box>
          )}
        </Paper>
      )}

      {/* Households Table */}
      <Paper elevation={2} sx={{ overflow: 'hidden', borderRadius: 2, mb: 3 }}>
        <TableContainer sx={{ overflowX: 'auto', width: '100%' }}>
        <Table sx={{ minWidth: 820 }}>
          <TableHead sx={{ bgcolor: 'primary.main' }}>
            <TableRow>
              <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '12%', px: 1.5, fontSize: '0.925rem' }}>Household ID</TableCell>
              <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '10%', px: 1.5, fontSize: '0.925rem' }}>House Number</TableCell>
              <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '14%', px: 1.5, fontSize: '0.925rem' }}>Street Name</TableCell>
              <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '14%', px: 1.5, fontSize: '0.925rem' }}>Representative</TableCell>
              <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '11%', px: 1.5, fontSize: '0.925rem' }}>Surname</TableCell>
              <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '12%', px: 1.5, fontSize: '0.925rem', textAlign: 'center' }}>Years of Residency</TableCell>
              <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '16%', px: 1.5, fontSize: '0.925rem' }}>Family Member(s)</TableCell>
              <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '10%', px: 1.5, fontSize: '0.925rem' }}>Total</TableCell>
              <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '10%', px: 1.5, fontSize: '0.925rem', textAlign: 'center' }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 3 }}>
                  Loading households...
                </TableCell>
              </TableRow>
            ) : filteredHouseholds.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 12 }}>
                  <Home sx={{ fontSize: 80, color: 'text.secondary', mb: 2, opacity: 0.5 }} />
                  <Typography variant="h5" color="textSecondary" gutterBottom>
                    {households.length === 0 ? 'No Households Found' : 'No Matching Households'}
                  </Typography>
                  <Typography variant="body1" color="textSecondary" sx={{ mb: 4, maxWidth: 400, mx: 'auto' }}>
                    {households.length === 0 
                      ? 'Get started by adding your first household to the system'
                      : 'Try adjusting your search or filters to find what you\'re looking for'}
                  </Typography>
                  {households.length === 0 ? (
                    <Button
                      variant="contained"
                      size="large"
                      startIcon={<Add />}
                      onClick={handleAdd}
                      sx={{ px: 4 }}
                    >
                      Add First Household
                    </Button>
                  ) : isSuperAdmin() ? (
                    <Button
                      variant="outlined"
                      size="large"
                      onClick={() => {
                        setSearchTerm('');
                        setStreetFilter('all');
                        setMemberFilter('all');
                        setSortBy('id-asc');
                      }}
                      sx={{ px: 4 }}
                    >
                      Clear All Filters
                    </Button>
                  ) : null}
                </TableCell>
              </TableRow>
            ) : (
              filteredHouseholds.map((household) => {
                const address = parseAddress(household.address);
                const members = getHouseholdMembers(household);
                const totalMembers = household.total_family_member || household.total_members || members.length;

                return (
                  <TableRow key={household.id} hover>
                    <TableCell>
                      <Typography variant="subtitle1" fontWeight="bold" style={numberStyle}>
                        {household.household_id || household.household_no || 'N/A'}
                      </Typography>
                      {household.id && (
                        <Typography variant="caption" color="textSecondary">
                          ID: {household.id}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Home sx={{ color: 'primary.main', fontSize: 18 }} />
                        <Typography variant="body1">
                          {household.house_number || address.houseNumber || 'N/A'}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <LocationOn sx={{ color: 'secondary.main', fontSize: 16 }} />
                        <Typography variant="body2" sx={{ maxWidth: 200 }}>
                          {household.street_name || address.street || 'N/A'}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Person sx={{ color: 'primary.main', fontSize: 16 }} />
                        <Typography variant="body2">
                          {household.household_representative || household.head_of_family || 'N/A'}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight="medium">
                        {household.household_surname || 'N/A'}
                      </Typography>
                    </TableCell>
                    <TableCell align="center">
                      {household.year_of_residency ? (
                        <Box>
                          <Typography variant="body2" fontWeight="bold" color="primary.main">
                            {formatYearsOfResidency(household.year_of_residency)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            Since {household.year_of_residency}
                          </Typography>
                        </Box>
                      ) : (
                        <Typography variant="body2" color="text.secondary">
                          N/A
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Box>
                        {members.length > 0 ? (
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<People />}
                            onClick={() => handleOpenMembers(household)}
                          >
                            View Members ({members.length})
                          </Button>
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            N/A
                          </Typography>
                        )}
                        {household.contact_number && (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
                            <Phone sx={{ color: 'text.secondary', fontSize: 14 }} />
                            <Chip
                              label={household.contact_number}
                              size="small"
                              variant="outlined"
                            />
                          </Box>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell align="center">
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
                        <People sx={{ color: 'success.main', fontSize: 18 }} />
                        <Typography style={numberStyle}>
                          {totalMembers}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                        {/* Edit button - Available for both Super Admin and Sub-Admin */}
                        <IconButton
                          color="warning"
                          onClick={() => handleEdit(household)}
                          size="small"
                          title="Edit"
                          sx={{ 
                            bgcolor: 'warning.50', 
                            '&:hover': { bgcolor: 'warning.100' },
                            padding: '8px'
                          }}
                        >
                          <Edit />
                        </IconButton>
                        
                        {/* Delete button - Super Admin only */}
                        {isSuperAdmin() && (
                          <IconButton
                            color="error"
                            onClick={() => handleDelete(household.id)}
                            size="small"
                            title="Delete"
                            sx={{ 
                              bgcolor: 'error.50', 
                              '&:hover': { bgcolor: 'error.100' },
                              padding: '8px'
                            }}
                          >
                            <Delete />
                          </IconButton>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
        </TableContainer>
      </Paper>

      {/* Additional info if using Option 2 (keeping detailed schema) */}
      {households.some(h => h.economic_class || h.housing_type) && (
        <Paper elevation={1} sx={{ mt: 3, p: 2 }}>
          <Typography variant="subtitle2" color="textSecondary" gutterBottom>
            Note: Some households have additional data not shown in the main table.
            To view/edit full details, please edit individual households.
          </Typography>
        </Paper>
      )}

      {/* Household Form Dialog */}
      <Dialog
        open={openForm}
        onClose={handleFormClose}
        maxWidth="md"
        fullWidth
        scroll="paper"
        PaperProps={{
          sx: { borderRadius: 2 }
        }}
      >
        <DialogTitle sx={{ 
            bgcolor: 'primary.main', 
            color: 'white',
            fontWeight: 'bold'
          }}>
          {editingHousehold ? 'Edit Household' : 'Add New Household'}
        </DialogTitle>
        <DialogContent>
          <HouseholdForm
            key={editingHousehold?.id ?? 'new'}
            initialData={editingHousehold || {}}
            onSubmit={handleFormSubmit}
            onCancel={handleFormClose}
            loading={formLoading}
          />
        </DialogContent>
      </Dialog>

      {/* Family Members List Dialog */}
      <Dialog
        open={membersDialog.open}
        onClose={handleCloseMembers}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2 } }}
      >
        <DialogTitle sx={{
          bgcolor: 'primary.main',
          color: 'white',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          gap: 1
        }}>
          <People />
          Family Members
          {membersDialog.household && (
            <Typography variant="body2" sx={{ ml: 'auto', opacity: 0.85 }}>
              {membersDialog.household.household_id || membersDialog.household.household_no
                ? `Household #${membersDialog.household.household_id || membersDialog.household.household_no}`
                : ''}
            </Typography>
          )}
        </DialogTitle>
        <DialogContent dividers sx={{ p: 0 }}>
          {membersDialog.household && (
            <List disablePadding>
              {getHouseholdMembers(membersDialog.household).map((member, index) => (
                <ListItem
                  key={`${membersDialog.household.id}-dialog-member-${index}`}
                  divider
                  secondaryAction={
                    <Chip
                      label={
                        member.age !== null && member.age !== undefined
                          ? `${member.age} ${member.age === 1 ? 'yr' : 'yrs'} old`
                          : 'Age N/A'
                      }
                      size="small"
                      color={member.age !== null && member.age !== undefined ? 'primary' : 'default'}
                      variant="outlined"
                      sx={{ fontWeight: 600 }}
                    />
                  }
                >
                  <ListItemAvatar>
                    <Avatar sx={{ bgcolor: 'primary.light' }}>
                      <Person />
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={member.name}
                    secondary={
                      member.age !== null && member.age !== undefined
                        ? `Age: ${member.age} ${member.age === 1 ? 'year' : 'years'} old`
                        : 'Age not specified'
                    }
                    sx={{ pr: 10 }}
                  />
                </ListItem>
              ))}
              {getHouseholdMembers(membersDialog.household).length === 0 && (
                <ListItem>
                  <ListItemText primary="No family members listed." />
                </ListItem>
              )}
            </List>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseMembers}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar for notifications */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert 
          onClose={() => setSnackbar({ ...snackbar, open: false })} 
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
