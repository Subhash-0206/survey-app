import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

// The access token lives in memory only. The refresh token is an httpOnly cookie set by the backend.
let accessToken = null;
let authFailureHandler = null;

export const setAccessToken = (token) => {
  accessToken = token;
};
export const getAccessToken = () => accessToken;
export const setAuthFailureHandler = (fn) => {
  authFailureHandler = fn;
};

const api = axios.create({ baseURL, withCredentials: true });
const raw = axios.create({ baseURL, withCredentials: true }); // no interceptors, used for refresh

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

let refreshing = null;

/** Single-flight refresh: refresh tokens are single use, so concurrent callers must share one request. */
export function refreshSession() {
  if (!refreshing) {
    refreshing = raw
      .post('/auth/refresh')
      .then(({ data }) => {
        accessToken = data.accessToken;
        return data;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

const AUTH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { config, response } = error;
    if (response?.status === 401 && config && !config._retried && !AUTH_PATHS.some((p) => config.url?.startsWith(p))) {
      config._retried = true;
      try {
        await refreshSession();
        config.headers.Authorization = `Bearer ${accessToken}`;
        return api(config);
      } catch {
        accessToken = null;
        authFailureHandler?.();
      }
    }
    return Promise.reject(error);
  },
);

/** Human readable message from an API error. */
export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const data = error?.response?.data;
  if (data?.fieldErrors?.length && !data.message?.includes('answers')) {
    return data.fieldErrors.map((f) => `${f.field}: ${f.message}`).join(', ');
  }
  if (data?.message) return data.message;
  if (error?.code === 'ERR_NETWORK') return 'Cannot reach the server. Check your connection.';
  return fallback;
}

/** Field errors as a { field: message } map. */
export function fieldErrors(error) {
  const list = error?.response?.data?.fieldErrors || [];
  return Object.fromEntries(list.map((f) => [f.field, f.message]));
}

export default api;
