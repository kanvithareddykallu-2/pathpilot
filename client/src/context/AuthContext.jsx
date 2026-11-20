import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authApi } from '../services/api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true); // true until the session check finishes

  // Restores the session after a page refresh by asking the server who we are.
  useEffect(() => {
    authApi.me().then((d) => setStudent(d.student)).catch(() => setStudent(null)).finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (payload) => {
    const d = await authApi.login(payload);
    setStudent(d.student);
  }, []);

  const register = useCallback(async (payload) => {
    const d = await authApi.register(payload);
    setStudent(d.student);
  }, []);

  const logout = useCallback(async () => {
    try { await authApi.logout(); } finally { setStudent(null); }
  }, []);

  // Keeps the sidebar/greeting in sync after the profile is edited.
  const updateStudent = useCallback((patch) => setStudent((s) => (s ? { ...s, ...patch } : s)), []);

  return (
    <AuthContext.Provider value={{ student, loading, login, register, logout, updateStudent }}>{children}</AuthContext.Provider>
  );
}
