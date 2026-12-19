import API from './axiosConfig';

export const getDocuments = () => API.get('/documents');
export const getDocument = (id) => API.get(`/documents/${id}`);
export const createDocument = (data) => API.post('/documents', data);
export const updateDocument = (id, data) => API.put(`/documents/${id}`, data);
export const deleteDocument = (id) => API.delete(`/documents/${id}`);
export const issueCertificate = (id, data) => API.put(`/documents/${id}/issue`, data);