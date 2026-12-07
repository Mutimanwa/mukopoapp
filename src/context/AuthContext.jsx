/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useCallback } from 'react';
import apiClient from '../services/api';

const AuthContext = createContext();

// Lecture initiale depuis le localStorage (sans effet secondaire)
const readStoredUser = () => {
  const userInfo = localStorage.getItem('userInfo');
  if (!userInfo) return null;
  try {
    return JSON.parse(userInfo);
  } catch {
    localStorage.removeItem('userInfo');
    return null;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [loading] = useState(false); // l'utilisateur est lu de façon synchrone

  const login = async (email, password) => {
    try {
      const { data } = await apiClient.post('/auth/login', { email, password });

      const loggedUser = {
        _id: data._id,
        name: data.name,
        email: data.email,
        role: data.role.toLowerCase(),
      };

      // Sauvegarder dans le localStorage
      localStorage.setItem('token', data.token);
      localStorage.setItem('userInfo', JSON.stringify(loggedUser));
      setUser(loggedUser);

      return { success: true };
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || 'Erreur de connexion',
      };
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('userInfo');
    setUser(null);
  };

  // Mise à jour du profil dans le contexte + localStorage
  const updateUser = useCallback((partial) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...partial };
      if (next.role) next.role = String(next.role).toLowerCase();
      localStorage.setItem('userInfo', JSON.stringify(next));
      return next;
    });
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
