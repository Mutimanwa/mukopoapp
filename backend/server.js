import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from './src/config/db.js';

// Configuration de l'environnement
dotenv.config();

// Connexion à la base de données
connectDB();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Middlewares
app.use(cors());
app.use(express.json()); // Pour parser le JSON
app.use(express.urlencoded({ extended: true }));

// Fichiers statiques (justificatifs téléversés)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Route de base de l'API
app.get('/api', (req, res) => {
    res.send('API MukopoApp en marche...');
});

// Importation des routes
import authRoutes from './src/routes/authRoutes.js';
import userRoutes from './src/routes/userRoutes.js';
import expenseRoutes from './src/routes/expenseRoutes.js';
import auditRoutes from './src/routes/auditRoutes.js';
import uploadRoutes from './src/routes/uploadRoutes.js';

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/auditlogs', auditRoutes);
app.use('/api/upload', uploadRoutes);

// Gestion des erreurs (multer / inattendues) — signature Express à 4 arguments
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    console.error(err);
    res.status(err.status || 500).json({ message: err.message || 'Erreur serveur' });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server est en cours d'exécution sur le port ${PORT}`);
});
