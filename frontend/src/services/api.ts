import axios from 'axios';

// Always use the backend URL from environment variable
const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

export const api = axios.create({
  baseURL: `${BACKEND_URL}/api`,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request interceptor for logging
api.interceptors.request.use(
  (config) => {
    const fullUrl = `${config.baseURL}${config.url}`;
    console.log('=== API REQUEST ===');
    console.log('Method:', config.method?.toUpperCase());
    console.log('Full URL:', fullUrl);
    console.log('==================');
    return config;
  },
  (error) => {
    console.error('Request Error:', error);
    return Promise.reject(error);
  }
);

// Add response interceptor for error handling
api.interceptors.response.use(
  (response) => {
    console.log('=== API RESPONSE ===');
    console.log('Status:', response.status);
    console.log('URL:', response.config.url);
    console.log('Data (first 200 chars):', JSON.stringify(response.data).substring(0, 200));
    console.log('====================');
    return response;
  },
  (error) => {
    console.error('=== API ERROR ===');
    console.error('Method:', error.config?.method?.toUpperCase());
    console.error('Full URL:', `${error.config?.baseURL}${error.config?.url}`);
    console.error('Status:', error.response?.status);
    console.error('Response body (first 200 chars):', JSON.stringify(error.response?.data || error.message).substring(0, 200));
    console.error('=================');
    return Promise.reject(error);
  }
);
