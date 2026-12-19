import React, { useEffect, useState, useCallback } from 'react';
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
  Paper,
  IconButton,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  Grid,
  Avatar,
  TextField,
  InputAdornment,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Alert,
  Snackbar
} from '@mui/material';
import { Edit, Delete, Add, Description, Gavel, CheckCircle, PendingActions, Cancel, Search, Clear, FilterList, Info } from '@mui/icons-material';
import { getComplaints, createComplaints, updateComplaints, updateComplaintStatus, getComplaintStatusHistory, deleteComplaints } from '../api/complaintsApi';
import { getResidents } from '../api/residentsApi';
import ComplaintForm from '../components/ComplaintForm';
import { PH_COMPLAINT_TYPES } from '../constants/complaintTypes';
import { useAuth } from '../components/AuthContext';
import { debounce } from 'lodash';

export default function ComplaintsPage() {
  const { isSuperAdmin } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [filteredComplaints, setFilteredComplaints] = useState([]);
  const [residents, setResidents] = useState([]);
  const [editingComplaint, setEditingComplaint] = useState(null);
  const [openForm, setOpenForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [statusHistory, setStatusHistory] = useState([]);
  const [statusUpdatingId, setStatusUpdatingId] = useState(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  const STATUS_OPTIONS = ['Pending', 'Under Investigation', 'Resolved', 'Dismissed'];

  // Search and filter states - ONLY for Super Admin
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dateSort, setDateSort] = useState('newest');

  const showSnackbar = (message, severity = 'success') => {
    setSnackbar({ open: true, message, severity });
  };

  const loadComplaints = async () => {
    try {
      setLoading(true);
      const response = await getComplaints();
      
      let complaintsData = [];
      
      if (Array.isArray(response)) {
        complaintsData = response;
      } else if (Array.isArray(response?.data)) {
        complaintsData = response.data;
      } else if (Array.isArray(response?.data?.data)) {
        complaintsData = response.data.data;
      } else if (Array.isArray(response?.data?.complaints)) {
        complaintsData = response.data.complaints;
      }
      
      setComplaints(complaintsData || []);
      // Sub-Admins see all complaints without filtering
      setFilteredComplaints(complaintsData || []);
    } catch (err) {
      console.error('Error loading complaints:', err);
      showSnackbar('Failed to load complaints', 'error');
      setComplaints([]);
      setFilteredComplaints([]);
    } finally {
      setLoading(false);
    }
  };

  const loadResidents = async () => {
    try {
      const [activeRes, inactiveRes] = await Promise.all([
        getResidents('active'),
        getResidents('inactive'),
      ]);
      setResidents([...(activeRes.data || []), ...(inactiveRes.data || [])]);
    } catch (err) {
      console.error('Error loading residents for complaint form:', err);
    }
  };

  useEffect(() => {
    loadComplaints();
    loadResidents();
  }, []);

  // Filter complaints based on search term and filters - ONLY for Super Admin
  useEffect(() => {
    let results = [...complaints];

    // Only apply filters if user is Super Admin
    if (isSuperAdmin()) {
      // Apply search term filter
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        results = results.filter(complaint => 
          (complaint.complainant_name?.toLowerCase().includes(term)) ||
          (complaint.respondent_name?.toLowerCase().includes(term)) ||
          (complaint.complaint_type?.toLowerCase().includes(term)) ||
          (complaint.status?.toLowerCase().includes(term)) ||
          (complaint.incident_details?.toLowerCase().includes(term))
        );
      }

      // Apply status filter
      if (statusFilter !== 'all') {
        results = results.filter(complaint => 
          complaint.status?.toLowerCase() === statusFilter.toLowerCase()
        );
      }

      // Apply type filter
      if (typeFilter !== 'all') {
        results = results.filter(complaint => 
          complaint.complaint_type?.toLowerCase() === typeFilter.toLowerCase()
        );
      }

      // Apply date sorting
      results.sort((a, b) => {
        const dateA = new Date(a.date_filed || a.createdAt || 0);
        const dateB = new Date(b.date_filed || b.createdAt || 0);
        return dateSort === 'newest' ? dateB - dateA : dateA - dateB;
      });
    } else {
      // Sub-Admins see all complaints sorted by newest first
      results.sort((a, b) => {
        const dateA = new Date(a.date_filed || a.createdAt || 0);
        const dateB = new Date(b.date_filed || b.createdAt || 0);
        return dateB - dateA; // Newest first
      });
    }

    setFilteredComplaints(results);
  }, [complaints, searchTerm, statusFilter, typeFilter, dateSort, isSuperAdmin]);

  // Debounced search handler - ONLY for Super Admin
  const handleSearch = useCallback(
    debounce((value) => {
      setSearchTerm(value);
    }, 300),
    []
  );

  const handleSearchChange = (event) => {
    if (isSuperAdmin()) {
      handleSearch(event.target.value);
    }
  };

  const handleClearSearch = () => {
    if (isSuperAdmin()) {
      setSearchTerm('');
      handleSearch.cancel();
    }
  };

  const handleAdd = () => {
    setEditingComplaint(null);
    setOpenForm(true);
  };

  const handleEdit = (complaint, e) => {
    if (e) e.stopPropagation();
    setEditingComplaint(complaint);
    setOpenForm(true);
  };

  const handleDelete = async (id, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this complaint?')) return;
    
    try {
      await deleteComplaints(id);
      showSnackbar('Complaint deleted successfully');
      loadComplaints();
    } catch (err) {
      console.error('Error deleting complaint:', err);
      showSnackbar('Failed to delete complaint', 'error');
    }
  };

  const handleViewDetails = async (complaint) => {
    setSelectedComplaint(complaint);
    setDetailOpen(true);
    setStatusHistory([]);

    try {
      const response = await getComplaintStatusHistory(complaint.id);
      const history = Array.isArray(response?.data) ? response.data : [];
      setStatusHistory(history);
    } catch (err) {
      console.error('Error loading status history:', err);
    }
  };

  const handleCloseDetails = () => {
    setDetailOpen(false);
    setSelectedComplaint(null);
    setStatusHistory([]);
  };

  const handleStatusChange = async (complaint, newStatus, e) => {
    if (e) {
      e.stopPropagation();
    }

    if (!newStatus || newStatus === complaint.status) return;

    const complaintId = Number(complaint.id || complaint._id);
    if (!complaintId) {
      showSnackbar('Invalid complaint record', 'error');
      return;
    }

    try {
      setStatusUpdatingId(complaintId);
      const response = await updateComplaintStatus(complaintId, newStatus);
      const updated = response?.data ?? response;

      setComplaints((prev) =>
        prev.map((c) => (Number(c.id) === complaintId ? { ...c, ...updated } : c))
      );

      if (selectedComplaint?.id === complaintId) {
        setSelectedComplaint((prev) => ({ ...prev, ...updated }));
        const historyResponse = await getComplaintStatusHistory(complaintId);
        const history = Array.isArray(historyResponse?.data) ? historyResponse.data : [];
        setStatusHistory(history);
      }

      showSnackbar(`Status updated to "${newStatus}"`);
    } catch (err) {
      console.error('Error updating status:', err);
      showSnackbar(err.response?.data?.error || err.response?.data?.message || 'Failed to update status', 'error');
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const handleFormSubmit = async (formData) => {
    try {
      setFormLoading(true);
      
      if (editingComplaint) {
        await updateComplaints(editingComplaint.id, formData);
        showSnackbar('Complaint updated successfully');
      } else {
        await createComplaints(formData);
        showSnackbar('Complaint added successfully');
      }
      
      setOpenForm(false);
      setEditingComplaint(null);
      loadComplaints();
    } catch (err) {
      console.error('Error saving complaint:', err);
      const errorMessage = err.response?.data?.message || 
                          err.response?.data?.error || 
                          'Failed to save complaint';
      showSnackbar(errorMessage, 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleFormClose = () => {
    setOpenForm(false);
    setEditingComplaint(null);
  };

  // Function to get status color and icon
  const getStatusInfo = (status) => {
    switch ((status || '').toLowerCase()) {
      case 'resolved':
        return { color: 'success', icon: <CheckCircle sx={{ fontSize: 16 }} /> };
      case 'under investigation':
      case 'investigating':
        return { color: 'warning', icon: <PendingActions sx={{ fontSize: 16 }} /> };
      case 'pending':
        return { color: 'info', icon: <PendingActions sx={{ fontSize: 16 }} /> };
      case 'dismissed':
      case 'rejected':
        return { color: 'error', icon: <Cancel sx={{ fontSize: 16 }} /> };
      default:
        return { color: 'default', icon: <Description sx={{ fontSize: 16 }} /> };
    }
  };

  // Function to get complaint type color
  const getTypeColor = (type) => {
    switch ((type || '').toLowerCase()) {
      case 'criminal':
        return 'error';
      case 'civil':
        return 'warning';
      case 'administrative':
        return 'info';
      case 'barangay':
        return 'success';
      default:
        return 'default';
    }
  };

  // Get unique status values for filter - ONLY for Super Admin
  const getUniqueStatuses = () => {
    const statuses = complaints
      .map(c => c.status)
      .filter(Boolean)
      .filter((value, index, self) => self.indexOf(value) === index);
    return ['all', ...statuses];
  };

  // Get unique complaint types for filter - ONLY for Super Admin
  const getUniqueTypes = () => {
    const types = complaints
      .map(c => c.complaint_type)
      .filter(Boolean)
      .filter((value, index, self) => self.indexOf(value) === index);
    return ['all', ...types];
  };

  // Format date for display
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch (error) {
      return 'Invalid Date';
    }
  };

  // Format datetime for display
  const formatDateTime = (dateString) => {
    if (!dateString) return 'N/A';
    
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      return 'Invalid Date';
    }
  };

  // Get initials for avatar
  const getInitials = (name) => {
    if (!name) return '?';
    return name
      .split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  };

  return (
    <Box sx={{ 
      width: '100%', 
      flex: 1,
      minHeight: 'calc(100vh - 64px)', 
      bgcolor: 'grey.50'
    }}>
      {/* Main Content Container */}
      <Box sx={{ 
        width: '100%', 
        px: { xs: 2, sm: 3, md: 4 },
        py: { xs: 2, sm: 3 },
        boxSizing: 'border-box'
      }}>
        
        {/* Header Section */}
        <Box sx={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: { xs: 'stretch', sm: 'center' },
          flexDirection: { xs: 'column', sm: 'row' },
          mb: 3,
          gap: 2
        }}>
          <Typography variant="h5" component="h1" fontWeight="bold" color="primary" sx={{ fontSize: { xs: '1.45rem', sm: '1.75rem' } }}>
            Complaints Management
          </Typography>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={handleAdd}
            sx={{ 
              minWidth: { sm: 160 }, 
              height: 44,
              width: { xs: '100%', sm: 'auto' },
              flexShrink: 0
            }}
          >
            ADD COMPLAINT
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
              <strong>Sub-Admin Access:</strong> You can view, add, and edit complaints, but cannot search, filter, 
              delete, or sort. Contact a Super Administrator for full access.
            </Typography>
          </Alert>
        )}

        {/* Search and Filter Navigation Bar - ONLY for Super Admin */}
        {isSuperAdmin() && (
          <Paper 
            elevation={1} 
            sx={{ 
              p: { xs: 2, sm: 3 },
              mb: 3,
              bgcolor: 'white',
              borderRadius: 2,
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              width: '100%'
            }}
          >
            <Grid container spacing={2} alignItems="center">
              {/* Search Input */}
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  fullWidth
                  placeholder="Search by complainant, respondent, type, or details..."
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

              {/* Status Filter */}
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Status</InputLabel>
                  <Select
                    value={statusFilter}
                    label="Status"
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <MenuItem value="all">All Statuses</MenuItem>
                    {getUniqueStatuses()
                      .filter(status => status !== 'all')
                      .map((status) => (
                        <MenuItem key={status} value={status}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            {getStatusInfo(status).icon}
                            <Typography sx={{ textTransform: 'capitalize' }}>
                              {status}
                            </Typography>
                          </Box>
                        </MenuItem>
                      ))}
                  </Select>
                </FormControl>
              </Grid>

              {/* Type Filter */}
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Type</InputLabel>
                  <Select
                    value={typeFilter}
                    label="Type"
                    onChange={(e) => setTypeFilter(e.target.value)}
                  >
                    <MenuItem value="all">All Types</MenuItem>
                    {getUniqueTypes()
                      .filter(type => type !== 'all')
                      .map((type) => (
                        <MenuItem key={type} value={type}>
                          <Chip 
                            label={type}
                            color={getTypeColor(type)}
                            size="small"
                            variant="outlined"
                            sx={{ textTransform: 'capitalize' }}
                          />
                        </MenuItem>
                      ))}
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            {/* Active Filters Display - Super Admin only */}
            {(searchTerm || statusFilter !== 'all' || typeFilter !== 'all') && (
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
                {statusFilter !== 'all' && (
                  <Chip
                    label={`Status: ${statusFilter}`}
                    size="small"
                    onDelete={() => setStatusFilter('all')}
                    icon={getStatusInfo(statusFilter).icon}
                    color={getStatusInfo(statusFilter).color}
                  />
                )}
                {typeFilter !== 'all' && (
                  <Chip
                    label={`Type: ${typeFilter}`}
                    size="small"
                    onDelete={() => setTypeFilter('all')}
                    color={getTypeColor(typeFilter)}
                    variant="outlined"
                  />
                )}
              </Box>
            )}
          </Paper>
        )}

        {/* Complaints Table */}
        <Paper 
          elevation={1} 
          sx={{ 
            overflow: 'hidden',
            bgcolor: 'white',
            borderRadius: 2,
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
            width: '100%'
          }}
        >
          <TableContainer sx={{ overflowX: 'auto', width: '100%' }}>
          <Table sx={{ 
            width: '100%',
            minWidth: 860
          }}>
            <TableHead sx={{ bgcolor: 'primary.main' }}>
              <TableRow>
                <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '18%', px: 1.5, fontSize: '0.925rem' }}>Complainant</TableCell>
                <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '18%', px: 1.5, fontSize: '0.925rem' }}>Complained About</TableCell>
                <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '22%', px: 1.5, fontSize: '0.925rem' }}>Complaint Type</TableCell>
                <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '14%', px: 1.5, fontSize: '0.925rem' }}>Date Filed</TableCell>
                <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '16%', px: 1.5, fontSize: '0.925rem' }}>Status</TableCell>
                <TableCell sx={{ color: 'white', fontWeight: 'bold', width: '12%', px: 1.5, fontSize: '0.925rem', textAlign: 'center' }}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                    <Typography variant="body1">Loading complaints...</Typography>
                  </TableCell>
                </TableRow>
              ) : filteredComplaints.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 12 }}>
                    <Gavel sx={{ fontSize: 80, color: 'text.secondary', mb: 2, opacity: 0.5 }} />
                    <Typography variant="h5" color="text.secondary" gutterBottom>
                      {complaints.length === 0 ? 'No Complaints Found' : 'No Matching Complaints'}
                    </Typography>
                    <Typography variant="body1" color="text.secondary" sx={{ mb: 4, maxWidth: 400, mx: 'auto' }}>
                      {complaints.length === 0 
                        ? 'Get started by filing your first complaint'
                        : 'Try adjusting your search or filters to find what you\'re looking for'}
                    </Typography>
                    {complaints.length === 0 ? (
                      <Button
                        variant="contained"
                        size="large"
                        startIcon={<Add />}
                        onClick={handleAdd}
                        sx={{ px: 4 }}
                      >
                        File First Complaint
                      </Button>
                    ) : isSuperAdmin() ? (
                      <Button
                        variant="outlined"
                        size="large"
                        onClick={() => {
                          setSearchTerm('');
                          setStatusFilter('all');
                          setTypeFilter('all');
                          handleSearch.cancel();
                        }}
                        sx={{ px: 4 }}
                      >
                        Clear All Filters
                      </Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              ) : (
                filteredComplaints.map((complaint) => {
                  const typeColor = getTypeColor(complaint.complaint_type);
                  
                  return (
                    <TableRow 
                      key={complaint.id || complaint._id} 
                      hover 
                      sx={{ 
                        cursor: 'pointer',
                        '&:hover': { bgcolor: 'action.hover' },
                        transition: 'background-color 0.2s'
                      }}
                      onClick={() => handleViewDetails(complaint)}
                    >
                      <TableCell sx={{ px: 1.5 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Avatar
                            sx={{ 
                              width: 34, 
                              height: 34,
                              bgcolor: 'primary.100',
                              color: 'primary.main',
                              fontSize: '0.85rem'
                            }}
                          >
                            {getInitials(complaint.complainant_name || 'N/A')}
                          </Avatar>
                          <Typography variant="subtitle1" fontWeight="medium" sx={{ fontSize: '0.95rem', lineHeight: 1.3 }}>
                            {complaint.complainant_name || 'N/A'}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ px: 1.5 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Avatar
                            sx={{ 
                              width: 34, 
                              height: 34,
                              bgcolor: 'grey.200',
                              color: 'text.secondary',
                              fontSize: '0.85rem'
                            }}
                          >
                            {getInitials(complaint.respondent_name || 'N/A')}
                          </Avatar>
                          <Typography variant="subtitle1" fontWeight="medium" sx={{ fontSize: '0.95rem', lineHeight: 1.3 }}>
                            {complaint.respondent_name || 'N/A'}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ px: 1.5 }}>
                        <Chip 
                          label={complaint.complaint_type || 'N/A'}
                          color={typeColor}
                          size="small"
                          variant="outlined"
                          sx={{ 
                            fontSize: '0.85rem', 
                            height: 28,
                            textTransform: 'capitalize'
                          }}
                        />
                      </TableCell>
                      <TableCell sx={{ px: 1.5 }}>
                        <Typography variant="body2" sx={{ fontSize: '0.925rem', lineHeight: 1.35 }}>
                          {formatDate(complaint.date_filed)}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ px: 1.5 }} onClick={(e) => e.stopPropagation()}>
                        <FormControl size="small" fullWidth disabled={statusUpdatingId === (complaint.id || complaint._id)}>
                          <Select
                            value={complaint.status || 'Pending'}
                            onChange={(e) => handleStatusChange(complaint, e.target.value, e)}
                            onClick={(e) => e.stopPropagation()}
                            sx={{
                              fontSize: '0.875rem',
                              height: 36,
                              bgcolor: 'grey.50',
                              '& .MuiSelect-select': { py: 0.5 }
                            }}
                          >
                            {STATUS_OPTIONS.map((status) => (
                              <MenuItem key={status} value={status} sx={{ fontSize: '0.925rem' }}>
                                {status}
                              </MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, fontSize: '0.8rem' }}>
                          Updated: {formatDateTime(complaint.updated_at)}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ px: 1 }}>
                        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                          {/* Edit button - Available for both Super Admin and Sub-Admin */}
                          <IconButton
                            color="warning"
                            onClick={(e) => handleEdit(complaint, e)}
                            size="small"
                            sx={{ 
                              bgcolor: 'warning.50',
                              '&:hover': { bgcolor: 'warning.100' },
                              padding: '6px'
                            }}
                          >
                            <Edit sx={{ fontSize: '1.1rem' }} />
                          </IconButton>
                          
                          {/* Delete button - Super Admin only */}
                          {isSuperAdmin() && (
                            <IconButton
                              color="error"
                              onClick={(e) => handleDelete(complaint.id || complaint._id, e)}
                              size="small"
                              sx={{ 
                                bgcolor: 'error.50',
                                '&:hover': { bgcolor: 'error.100' },
                                padding: '6px'
                              }}
                            >
                              <Delete sx={{ fontSize: '1.1rem' }} />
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

        {/* Complaint Form Dialog */}
        <Dialog
          open={openForm}
          onClose={handleFormClose}
          maxWidth="md"
          fullWidth
          PaperProps={{
            sx: { borderRadius: 2 }
          }}
        >
          <DialogTitle sx={{ 
            bgcolor: 'primary.main', 
            color: 'white',
            fontWeight: 'bold'
          }}>
            {editingComplaint ? 'Edit Complaint' : 'File New Complaint'}
          </DialogTitle>
          <DialogContent sx={{ p: { xs: 2, sm: 3 } }}>
            <ComplaintForm
              key={editingComplaint?.id ?? 'new'}
              initialData={editingComplaint || {}}
              residents={residents}
              onSubmit={handleFormSubmit}
              onCancel={handleFormClose}
              loading={formLoading}
            />
          </DialogContent>
        </Dialog>

        {/* Complaint Details Dialog */}
        <Dialog
          open={detailOpen}
          onClose={handleCloseDetails}
          maxWidth="md"
          fullWidth
          PaperProps={{
            sx: { borderRadius: 2 }
          }}
        >
          <DialogTitle sx={{ 
            bgcolor: 'primary.main', 
            color: 'white',
            fontWeight: 'bold'
          }}>
            Complaint Details
          </DialogTitle>
          <DialogContent sx={{ p: { xs: 2, sm: 3, md: 4 } }}>
            {selectedComplaint && (
              <Box sx={{ py: 1 }}>
                <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'center', sm: 'center' }, textAlign: { xs: 'center', sm: 'left' }, gap: { xs: 2, sm: 3 }, mb: 3 }}>
                  <Avatar
                    sx={{ 
                      width: { xs: 64, sm: 80 }, 
                      height: { xs: 64, sm: 80 }, 
                      bgcolor: 'primary.main',
                      fontSize: '1.5rem'
                    }}
                  >
                    <Gavel sx={{ fontSize: { xs: 32, sm: 40 } }} />
                  </Avatar>
                  <Box sx={{ flex: 1, width: '100%', minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: { xs: 'center', sm: 'space-between' }, flexWrap: 'wrap', gap: 2 }}>
                      <Typography variant="h4" gutterBottom fontWeight="bold" sx={{ fontSize: { xs: '1.35rem', sm: '1.75rem', md: '2rem' }, wordBreak: 'break-word' }}>
                        Complaint #{selectedComplaint.complaint_id || selectedComplaint.id}
                      </Typography>
                      <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 200 } }}>
                        <Select
                          value={selectedComplaint.status || 'Pending'}
                          onChange={(e) => handleStatusChange(selectedComplaint, e.target.value)}
                          disabled={statusUpdatingId === selectedComplaint.id}
                        >
                          {STATUS_OPTIONS.map((status) => (
                            <MenuItem key={status} value={status}>
                              {status}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </Box>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                      Last updated: {formatDateTime(selectedComplaint.updated_at)}
                    </Typography>
                    <Typography variant="h6" color="text.secondary">
                      {selectedComplaint.complaint_type || 'General Complaint'}
                    </Typography>
                  </Box>
                </Box>

                <Grid container spacing={3}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>Complainant</Typography>
                    <Typography variant="body1" gutterBottom fontWeight="medium">
                      {selectedComplaint.complainant_name || 'Not specified'}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>Respondent</Typography>
                    <Typography variant="body1" gutterBottom fontWeight="medium">
                      {selectedComplaint.respondent_name || 'Not specified'}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>Date Filed</Typography>
                    <Typography variant="body1" gutterBottom fontWeight="medium">
                      {formatDateTime(selectedComplaint.date_filed)}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>Complaint Type</Typography>
                    <Typography variant="body1" gutterBottom fontWeight="medium">
                      {selectedComplaint.complaint_type || 'Not specified'}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>Incident Details</Typography>
                    <Paper 
                      elevation={0} 
                      sx={{ 
                        p: 2, 
                        bgcolor: 'grey.50',
                        borderRadius: 1,
                        maxHeight: 200,
                        overflow: 'auto'
                      }}
                    >
                      <Typography variant="body1">
                        {selectedComplaint.incident_details || 'No details provided'}
                      </Typography>
                    </Paper>
                  </Grid>
                  {selectedComplaint.resolution_details && (
                    <Grid size={{ xs: 12 }}>
                      <Typography variant="subtitle2" color="text.secondary" gutterBottom>Resolution Details</Typography>
                      <Paper 
                        elevation={0} 
                        sx={{ 
                          p: 2, 
                          bgcolor: 'success.50',
                          borderRadius: 1,
                          maxHeight: 200,
                          overflow: 'auto'
                        }}
                      >
                        <Typography variant="body1">
                          {selectedComplaint.resolution_details}
                        </Typography>
                      </Paper>
                    </Grid>
                  )}
                  {selectedComplaint.notes && (
                    <Grid size={{ xs: 12 }}>
                      <Typography variant="subtitle2" color="text.secondary" gutterBottom>Additional Notes</Typography>
                      <Typography variant="body1" gutterBottom fontWeight="medium">
                        {selectedComplaint.notes}
                      </Typography>
                    </Grid>
                  )}
                  <Grid size={{ xs: 12 }}>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>Status Update History</Typography>
                    {statusHistory.length === 0 ? (
                      <Typography variant="body2" color="text.secondary">
                        No status updates recorded yet.
                      </Typography>
                    ) : (
                      <Paper elevation={0} sx={{ p: 2, bgcolor: 'grey.50', borderRadius: 1, maxHeight: 240, overflow: 'auto' }}>
                        {statusHistory.map((entry) => (
                          <Box
                            key={entry.id}
                            sx={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'flex-start',
                              flexWrap: 'wrap',
                              gap: 1,
                              py: 1,
                              borderBottom: '1px solid',
                              borderColor: 'divider',
                              '&:last-child': { borderBottom: 'none' }
                            }}
                          >
                            <Box>
                              <Typography variant="body2" fontWeight="medium">
                                {entry.old_status ? `${entry.old_status} → ${entry.new_status}` : `Set to ${entry.new_status}`}
                              </Typography>
                            </Box>
                            <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                              {formatDateTime(entry.updated_at)}
                            </Typography>
                          </Box>
                        ))}
                      </Paper>
                    )}
                  </Grid>
                </Grid>
              </Box>
            )}
          </DialogContent>
        </Dialog>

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
    </Box>
  );
}