// Penyimpanan token admin + pengecekan sesi ke server.
export const ADMIN_TOKEN_KEY = "smartlib_admin_token";

export type AdminProfile = { id: number; name: string; email: string };

export function getToken(): string | null {
  try {
    return (
      sessionStorage.getItem(ADMIN_TOKEN_KEY) ??
      localStorage.getItem(ADMIN_TOKEN_KEY)
    );
  } catch {
    return null;
  }
}

export function clearToken() {
  try {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    /* penyimpanan diblokir: tidak ada yang perlu dihapus */
  }
}

// Mengembalikan profil admin kalau token masih valid, selain itu null.
export async function fetchMe(): Promise<AdminProfile | null> {
  const token = getToken();
  if (!token) return null;
  try {
    const res = await fetch("/api/admin/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401 || res.status === 403) {
      clearToken();
      return null;
    }
    if (!res.ok) return null;
    const data = await res.json();
    return data.admin as AdminProfile;
  } catch {
    return null;
  }
}
