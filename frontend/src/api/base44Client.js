// Standalone replacement for the Base44 SDK client. Keeps the same shape
// (`base44.auth.*`, `base44.entities.*`) so the existing pages/components
// didn't need to be rewritten — only this adapter and AuthContext changed.
import { apiFetch, setToken } from './httpClient';

function entity(name) {
  return {
    list: (sort, limit) => apiFetch(`/api/entities/${name}?${new URLSearchParams({ sort: sort || '', limit: limit || '' })}`),
    filter: (filter, sort, limit) => apiFetch(`/api/entities/${name}/filter`, { method: 'POST', body: { filter, sort, limit } }),
    create: (data) => apiFetch(`/api/entities/${name}`, { method: 'POST', body: data }),
    update: (id, data) => apiFetch(`/api/entities/${name}/${id}`, { method: 'PUT', body: data }),
    delete: (id) => apiFetch(`/api/entities/${name}/${id}`, { method: 'DELETE' }),
  };
}

export const base44 = {
  auth: {
    me: () => apiFetch('/api/auth/me'),
    login: async (email, password) => {
      const { token, user } = await apiFetch('/api/auth/login', { method: 'POST', body: { email, password } });
      setToken(token);
      return user;
    },
    logout: (redirectUrl) => {
      setToken(null);
      if (redirectUrl) window.location.href = `${import.meta.env.BASE_URL}login`;
    },
    redirectToLogin: () => {
      window.location.href = `${import.meta.env.BASE_URL}login`;
    },
  },
  entities: {
    TimeEntry: entity('TimeEntry'),
    TimeUpdateRequest: entity('TimeUpdateRequest'),
    User: entity('User'),
    Settings: entity('Settings'),
  },
};
