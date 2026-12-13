const USER_KEY = 'lab11_user';

export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
}

export function saveCurrentUser(userData) {
  localStorage.setItem(USER_KEY, JSON.stringify(userData));
}

export function clearCurrentUser() {
  localStorage.removeItem(USER_KEY);
}

export function productImage(name) {
  const safeName = String(name).replace(/[<>&'"]/g, '');
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='220'><rect width='100%' height='100%' fill='%23e9ecef'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='%23495057' font-family='sans-serif' font-size='22'>${safeName}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export async function apiRequest(endpoint, options = {}) {
  const user = getCurrentUser();
  const headers = {
    'Content-Type': 'application/json',
    ...(user && user.token ? { Authorization: `Bearer ${user.token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`/api${endpoint}`, {
    ...options,
    headers,
  });

  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(json.message || json.error || `Request failed (${response.status})`);
  }

  return json && typeof json === 'object' && 'data' in json ? json.data : json;
}
