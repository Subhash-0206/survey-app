import api from './client';

export const login = (body) => api.post('/auth/login', body).then((r) => r.data);
export const register = (body) => api.post('/auth/register', body).then((r) => r.data);
export const logout = () => api.post('/auth/logout').then((r) => r.data);

export const updateProfile = (body) => api.put('/users/me', body).then((r) => r.data);
export const changePassword = (body) => api.put('/users/me/password', body).then((r) => r.data);
