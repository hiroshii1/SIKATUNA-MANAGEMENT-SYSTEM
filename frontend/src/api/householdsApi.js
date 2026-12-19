import API from './axiosConfig';

export const getHouseholds = () => API.get('/households');
export const getHousehold = (id) => API.get(`/households/${id}`);
export const createHousehold = (data) => API.post('/households', data);
export const updateHousehold = (id, data) => API.put(`/households/${id}`, data);
export const deleteHousehold = (id) => API.delete(`/households/${id}`);