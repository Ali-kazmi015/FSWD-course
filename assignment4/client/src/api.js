const TOKEN_KEY = 'fixflow_token';

// Helper function to call the NestJS backend API (/api/...).
// Automatically attaches the JWT Bearer token and unwraps { success, data, requestId }.
export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`/api${endpoint}`, {
    ...options,
    headers,
  });

  const json = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = Array.isArray(json.message)
      ? json.message.join(', ')
      : json.message || json.error || `Request failed (${response.status})`;
    throw new Error(message);
  }

  return json && typeof json === 'object' && 'data' in json ? json.data : json;
}
