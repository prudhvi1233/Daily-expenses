import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const userInfo = localStorage.getItem('userInfo');
  if (userInfo) {
    const { token } = JSON.parse(userInfo);
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const RETRY_DELAYS_MS = [4000, 6000, 8000];
const RETRYABLE_POST_PATHS = [
  '/users/login',
  '/users/login/send-otp',
  '/users/login/verify-otp',
];

const isRetryableRequest = (config) => {
  if (!config) return false;
  const method = (config.method || 'get').toLowerCase();
  if (method === 'get') return true;
  if (method === 'post' && config.url) {
    return RETRYABLE_POST_PATHS.some((path) => config.url.includes(path));
  }
  return false;
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    const status = error.response?.status;
    const isColdStartOrNetworkError =
      !error.response ||
      error.code === 'ECONNABORTED' ||
      status === 502 ||
      status === 503 ||
      status === 504;

    if (isColdStartOrNetworkError && isRetryableRequest(config)) {
      config._retryCount = config._retryCount || 0;
      if (config._retryCount < RETRY_DELAYS_MS.length) {
        const delayMs = RETRY_DELAYS_MS[config._retryCount];
        config._retryCount += 1;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        return api(config);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
