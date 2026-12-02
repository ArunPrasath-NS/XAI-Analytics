import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => Promise.reject(error));

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Allow fallback / demo mode or redirect to login
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (username, password) => api.post('/auth/login', { username, password }),
  register: (data) => api.post('/auth/register', data),
  me: () => api.get('/auth/me'),
};

export const projectAPI = {
  list: () => api.get('/projects'),
  create: (data) => api.post('/projects', data),
};

export const datasetAPI = {
  list: () => api.get('/datasets'),
  get: (id) => api.get(`/datasets/${id}`),
  preview: (id) => api.get(`/datasets/${id}/preview`),
  upload: (formData) => api.post('/datasets/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  delete: (id) => api.delete(`/datasets/${id}`),
  seedSamples: () => api.post('/datasets/seed-samples'),
};

export const preprocessingAPI = {
  trigger: (datasetId, config) => api.post(`/preprocessing/${datasetId}`, config),
  getSummary: (datasetId) => api.get(`/preprocessing/${datasetId}/summary`),
};

export const edaAPI = {
  getEDA: (datasetId) => api.get(`/eda/${datasetId}`),
};

export const automlAPI = {
  train: (config) => api.post('/automl/train', config),
  listExperiments: () => api.get('/automl/experiments'),
  getExperiment: (id) => api.get(`/automl/experiments/${id}`),
  getModel: (id) => api.get(`/automl/models/${id}`),
  compare: (experimentId) => api.get('/automl/compare', { params: { experiment_id: experimentId } }),
};

export const xaiAPI = {
  getShap: (modelId, inputSample = null) => api.post(`/xai/shap/${modelId}`, inputSample),
  getLime: (modelId, inputSample) => api.post(`/xai/lime/${modelId}`, inputSample),
};

export const predictionAPI = {
  predict: (modelId, inputData) => api.post(`/predictions/${modelId}`, { input_data: inputData }),
  getHistory: (modelId) => api.get(`/predictions/history/${modelId}`),
};

export const decisionSupportAPI = {
  getRecommendations: (modelId, inputSample = null) => api.post(`/decision-support/${modelId}`, inputSample),
  listSaved: (modelId) => api.get(`/decision-support/${modelId}/recommendations`),
};

export const reportAPI = {
  generate: (config) => api.post('/reports/generate', config),
  list: () => api.get('/reports'),
  downloadUrl: (id) => `${API_BASE_URL}/reports/download/${id}`,
};

export const dashboardAPI = {
  getStats: () => api.get('/dashboard/stats'),
};

export const powerbiAPI = {
  getDatasetFeed: (datasetId, limit) => api.get(`/powerbi/feed/datasets/${datasetId}`, { params: { limit } }),
  getModelsFeed: () => api.get('/powerbi/feed/models'),
  getXAIFeed: (modelId) => api.get(`/powerbi/feed/xai/${modelId}`),
  getPredictionsFeed: (modelId) => api.get(`/powerbi/feed/predictions/${modelId}`),
  getMQuery: (datasetId) => api.get(`/powerbi/m-query/${datasetId}`),
  getEmbedConfig: () => api.get('/powerbi/embed-config'),
  saveEmbedConfig: (config) => api.post('/powerbi/embed-config', config),
  getPBIDSUrl: (datasetId) => `${API_BASE_URL}/powerbi/pbids/${datasetId}`,
  // Direct SQL Integration
  getSQLConnectionInfo: () => api.get('/powerbi/sql/connection-info'),
  getSQLQueries: () => api.get('/powerbi/sql/queries'),
  previewSQL: (data) => api.post('/powerbi/sql/preview', data),
  syncSQL: () => api.post('/powerbi/sql/sync'),
  downloadViewsUrl: `${API_BASE_URL}/powerbi/sql/download-views`,
  getDashboardData: () => api.get('/powerbi/dashboard-data'),
};

export const chatbotAPI = {
  query: (data) => api.post('/chatbot/query', data),
};

export default api;
