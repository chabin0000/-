export const APP_NAME = 'SchoolMate AI';
// Use the same hostname as the page so localhost and 127.0.0.1 both work.
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? `http://${window.location.hostname}:8000/api`;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
