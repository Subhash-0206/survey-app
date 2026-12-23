import api from './client';

const data = (r) => r.data;

export const listSurveys = (params) => api.get('/surveys', { params }).then(data);
export const getSurvey = (id) => api.get(`/surveys/${id}`).then(data);
export const createSurvey = (body) => api.post('/surveys', body).then(data);
export const updateSurvey = (id, body) => api.put(`/surveys/${id}`, body).then(data);
export const deleteSurvey = (id) => api.delete(`/surveys/${id}`).then(data);
export const duplicateSurvey = (id) => api.post(`/surveys/${id}/duplicate`).then(data);
export const surveyAction = (id, action) => api.post(`/surveys/${id}/${action}`).then(data); // publish | close | archive
export const saveAsTemplate = (id) => api.post(`/surveys/${id}/save-as-template`).then(data);

export const addQuestion = (id, body) => api.post(`/surveys/${id}/questions`, body).then(data);
export const updateQuestion = (id, qid, body) => api.put(`/surveys/${id}/questions/${qid}`, body).then(data);
export const deleteQuestion = (id, qid) => api.delete(`/surveys/${id}/questions/${qid}`).then(data);
export const reorderQuestions = (id, ids) => api.put(`/surveys/${id}/questions/order`, { ids }).then(data);

export const addSection = (id, body) => api.post(`/surveys/${id}/sections`, body).then(data);
export const updateSection = (id, sid, body) => api.put(`/surveys/${id}/sections/${sid}`, body).then(data);
export const deleteSection = (id, sid) => api.delete(`/surveys/${id}/sections/${sid}`).then(data);

export const listTemplates = () => api.get('/templates').then(data);
export const useTemplate = (id) => api.post(`/templates/${id}/use`).then(data);
export const deleteTemplate = (id) => api.delete(`/templates/${id}`).then(data);

export const listCategories = () => api.get('/categories').then(data);
export const createCategory = (body) => api.post('/categories', body).then(data);
export const updateCategory = (id, body) => api.put(`/categories/${id}`, body).then(data);
export const deleteCategory = (id) => api.delete(`/categories/${id}`).then(data);
