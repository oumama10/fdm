import axios from 'axios';

const apiClient = axios.create({
  baseURL: '/api',
  withCredentials: true,
});

// Auth is carried entirely by httpOnly cookies (set by the backend on
// login/refresh) — the browser attaches them automatically on every
// request, so there's no Authorization header to manage here and no
// token ever touches JS-readable storage.

// Response interceptor: on 401, try refreshing the access token cookie
// once, then retry the original request.
let isRefreshing = false;
let failedQueue = [];

function processQueue(error) {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve();
    }
  });
  failedQueue = [];
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const url = originalRequest?.url || '';
    const isAuthRoute =
      url.includes('/auth/login/') ||
      url.includes('/auth/refresh/') ||
      url.includes('/auth/logout/');
    if (
      error.response &&
      error.response.status === 401 &&
      !isAuthRoute &&
      !originalRequest._retry
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(() => apiClient(originalRequest));
      }
      originalRequest._retry = true;
      isRefreshing = true;
      try {
        await apiClient.post('/auth/refresh/');
        processQueue(null);
        return apiClient(originalRequest);
      } catch (err) {
        processQueue(err);
        const { useAuthStore } = await import('../store/authStore');
        useAuthStore.getState().clearSession();
        window.location.href = '/login';
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export { apiClient };
