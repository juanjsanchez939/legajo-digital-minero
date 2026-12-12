export class OfflineError extends Error {
  constructor(message = 'Sin conexión a internet') {
    super(message);
    this.name = 'OfflineError';
  }
}

export interface ApiFetchConfig {
  /** Si es false, un 401 no dispara el refresh de token (usar en endpoints de auth). */
  reintentar401?: boolean;
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
  config: ApiFetchConfig = {}
): Promise<T> {
  const { reintentar401 = true } = config;
  const token = localStorage.getItem('accessToken');
  
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  // Con FormData el navegador debe generar el Content-Type multipart con su boundary
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  
  try {
    const response = await fetch(url, { ...options, headers });
    
    if (response.status === 401 && reintentar401) {
      const refreshed = await intentarRefreshToken();
      if (!refreshed) {
        throw new Error('Sesión expirada');
      }
      return apiFetch<T>(url, options, config);
    }
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Error en la solicitud' }));
      throw new Error(error.message || `HTTP ${response.status}`);
    }
    
    if (response.status === 204) {
      return undefined as T;
    }
    
    return await response.json();
  } catch (error) {
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new OfflineError();
    }
    throw error;
  }
}

export async function intentarRefreshToken(): Promise<boolean> {
  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) return false;
  
  try {
    const response = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    
    if (!response.ok) {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      return false;
    }
    
    const data = await response.json();
    localStorage.setItem('accessToken', data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    return true;
  } catch {
    return false;
  }
}
