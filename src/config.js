/**
 * API base URL. Uses .env in development; fallback ensures app works even if env isn't loaded.
 * Restart the dev server (npm start) after changing .env for changes to take effect.
 */
export const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://127.0.0.1:8000';
export const BASE_FARE = 480;
