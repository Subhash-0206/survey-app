import api from './client';

const data = (r) => r.data;

// ---- public (respondent) side
export const getPublicSurvey = (slug) => api.get(`/public/surveys/${slug}`).then(data);
export const submitResponse = (slug, body) => api.post(`/public/surveys/${slug}/responses`, body).then(data);

// ---- owner side
export const listResponses = (id, params) => api.get(`/surveys/${id}/responses`, { params }).then(data);
export const deleteResponse = (id, rid) => api.delete(`/surveys/${id}/responses/${rid}`).then(data);
export const deleteAllResponses = (id) => api.delete(`/surveys/${id}/responses`).then(data);

export const getSummary = (id, params) => api.get(`/surveys/${id}/results/summary`, { params }).then(data);
export const getQuestionResult = (id, qid, params) =>
  api.get(`/surveys/${id}/results/questions/${qid}`, { params }).then(data);

/** Downloads the CSV through the authenticated client and hands it to the browser. */
export async function downloadCsv(id, params) {
  const res = await api.get(`/surveys/${id}/responses/export`, {
    params: { format: 'csv', ...params },
    responseType: 'blob',
  });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = `survey-${id}-responses.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
