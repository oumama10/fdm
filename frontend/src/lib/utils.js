export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export function resolveMediaUrl(path) {
  if (!path) return null;
  return path.startsWith('http') ? path : `${API_URL}${path}`;
}
