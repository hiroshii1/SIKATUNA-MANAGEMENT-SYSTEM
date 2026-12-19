import API from './axiosConfig';

export const getComplaints = () => API.get('/complaints');
export const getComplaint = (id) => API.get(`/complaints/${id}`);
export const createComplaints = (data) => API.post('/complaints', data);
export const updateComplaints = (id, data) => API.put(`/complaints/${id}`, data);
export const updateComplaintStatus = (id, status) => API.patch(`/complaints/${id}/status`, { status });
export const getComplaintStatusHistory = (id) => API.get(`/complaints/${id}/status-history`);
export const deleteComplaints = (id) => API.delete(`/complaints/${id}`);

export default {
  getComplaints,
  getComplaint,
  createComplaints,
  updateComplaints,
  updateComplaintStatus,
  getComplaintStatusHistory,
  deleteComplaints
};