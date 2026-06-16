const API = 'https://localhost:8443';

function clearAuth() {
  localStorage.removeItem('authToken');
  localStorage.removeItem('userEmail');
  localStorage.removeItem('userRole');
}

/**
 * Wrapper oko fetch koji:
 * - Automatski dodaje Authorization header
 * - Na 401 (istekao/opozvan token) → briše auth i vraća na login
 * - Na 403 (nema dozvolu) → vraća na login
 */
export async function apiFetch(path, options = {}) {
  const token = localStorage.getItem('authToken');

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const res = await fetch(`${API}${path}`, { ...options, headers });

  if (res.status === 401) {
    clearAuth();
    window.location.replace('/');
    return res;
  }

  if (res.status === 403) {
    window.location.replace('/');
    return res;
  }

  return res;
}
