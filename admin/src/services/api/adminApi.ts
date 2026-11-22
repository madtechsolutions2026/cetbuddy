let unauthorizedHandler: ((reason?: string) => void) | null = null;

export function setAdminUnauthorizedHandler(fn: ((reason?: string) => void) | null) {
  unauthorizedHandler = fn;
}

export async function adminFetch(url: string, options: RequestInit = {}) {
  const token = localStorage.getItem('cetbuddy_admin_token');
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {})
  };
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({ success: false, message: `HTTP ${res.status}` }));

  if (!res.ok || !data.success) {
    const msg = String(data?.message || `Request failed (${res.status})`);
    const isSessionInvalid =
      res.status === 401 ||
      (res.status === 403 && /invalid or expired token|authentication required|user account not found|access requires one of \[admin\]/i.test(msg));

    if (isSessionInvalid) {
      localStorage.removeItem('cetbuddy_admin_token');
      localStorage.removeItem('cetbuddy_admin_user');
      const reason = 'Your admin session expired or is invalid. Please sign in again.';
      if (unauthorizedHandler) {
        try {
          unauthorizedHandler(reason);
        } catch (e) {
          console.error('Error invoking unauthorizedHandler:', e);
        }
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('cetbuddy:admin_unauthorized', {
          detail: { message: reason }
        }));
      }
      // Never throw an error to child components on session invalidation
      // to avoid triggering native browser alert dialogs.
      return new Promise<never>(() => {});
    }

    throw new Error(msg);
  }
  return data;
}

export async function adminUploadFile(file: File, folder = 'materials'): Promise<string> {
  const formData = new FormData();
  formData.append('folder', folder);
  formData.append('file', file);
  const res = await adminFetch('/api/uploads', {
    method: 'POST',
    body: formData
  });
  return res.file_url;
}
