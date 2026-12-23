import api from './client';

const data = (r) => r.data;

export const getStats = () => api.get('/admin/stats').then(data);
export const listUsers = (params) => api.get('/admin/users', { params }).then(data);
export const updateUser = (id, body) => api.put(`/admin/users/${id}`, body).then(data);
export const listAllSurveys = (params) => api.get('/admin/surveys', { params }).then(data);
