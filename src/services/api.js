import axios from 'axios';

// URL relative : en dev, Vite proxy redirige /api vers le backend (voir vite.config.js).
// Cela fonctionne aussi en aperçu (pas de localhost côté navigateur).
const apiClient = axios.create({
    baseURL: '/api',
    headers: {
        'Content-Type': 'application/json',
    },
});

// Intercepteur pour injecter le token JWT
apiClient.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        // Laisser le navigateur définir le Content-Type multipart (boundary) pour les uploads
        if (config.data instanceof FormData) {
            delete config.headers['Content-Type'];
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Intercepteur pour gérer les erreurs de réponse
apiClient.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response && error.response.status === 401) {
            // Token expiré ou invalide (sauf sur les pages d'authentification)
            const isAuthPage = window.location.pathname === '/connexion' ||
                window.location.pathname === '/inscription';
            if (!isAuthPage) {
                localStorage.removeItem('token');
                localStorage.removeItem('userInfo');
                window.location.href = '/connexion';
            }
        }
        return Promise.reject(error);
    }
);

export default apiClient;
