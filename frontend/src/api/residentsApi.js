import axios from './axiosConfig';

const buildFormData = (data) => {
  const formData = new FormData();
  Object.entries(data).forEach(([key, value]) => {
    if (key === 'photo') {
      if (value instanceof File) {
        formData.append('photo', value);
      }
    } else if (value !== null && value !== undefined && value !== '') {
      formData.append(key, typeof value === 'boolean' ? String(value) : value);
    }
  });
  return formData;
};

export const getResidents = async (status = 'active') => {
  const response = await axios.get('/residents', { params: { status } });
  return response;
};

export const getResident = async (id) => {
  const response = await axios.get(`/residents/${id}`);
  return response;
};

export const getResidentComplaints = async (id) => {
  const response = await axios.get(`/residents/${id}/complaints`);
  return response;
};

export const createResident = async (residentData) => {
  const response = await axios.post('/residents', buildFormData(residentData));
  return response;
};

export const updateResident = async (id, residentData) => {
  const response = await axios.put(`/residents/${id}`, buildFormData(residentData));
  return response;
};

export const deleteResident = async (id) => {
  const response = await axios.delete(`/residents/${id}`);
  return response;
};

export const transferOutResident = async (id, remarks) => {
  const response = await axios.patch(`/residents/${id}/transfer-out`, { remarks });
  return response;
};

export const restoreResident = async (id) => {
  const response = await axios.patch(`/residents/${id}/restore`);
  return response;
};

// Super admin only - Get statistics
export const getResidentStatistics = async () => {
  const response = await axios.get('/residents/statistics/summary');
  return response;
};