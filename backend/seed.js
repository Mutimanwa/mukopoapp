import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import users from '../src/users.js';
import User from './src/models/User.js';
import connectDB from './src/config/db.js';

// Obtenir le chemin du répertoire actuel (ES modules)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configurer dotenv pour trouver le fichier .env à la racine du backend
dotenv.config({ path: path.resolve(__dirname, '.env') });

// Connexion à la base de données
connectDB();

const importData = async () => {
    try {
        // Nettoyer la collection avant d'importer
        await User.deleteMany();
        console.log('🗑️ Collection users vidée...');

        // IMPORTANT : User.create déclenche le hook pre('save') qui hash le mot de passe.
        // insertMany ne déclenche PAS ce hook (les mots de passe resteraient en clair).
        const createdUsers = [];
        for (const userData of users) {
            const user = await User.create(userData);
            createdUsers.push(user);
        }

        console.log(`✅ ${createdUsers.length} utilisateurs importés avec succès !`);
        console.log('📋 Liste des utilisateurs créés:');
        createdUsers.forEach(user => {
            console.log(`   - ${user.name} (${user.email}) [${user.role}]`);
        });
        console.log('🔑 Mot de passe commun : password123');

        process.exit();
    } catch (error) {
        console.error(`❌ Erreur lors de l'importation: ${error.message}`);
        process.exit(1);
    }
};

const destroyData = async () => {
    try {
        await User.deleteMany();
        console.log('🗑️ Toutes les données utilisateurs ont été supprimées !');
        process.exit();
    } catch (error) {
        console.error(`❌ Erreur lors de la destruction: ${error.message}`);
        process.exit(1);
    }
};

// Logique pour exécuter l'import ou la destruction via la ligne de commande
if (process.argv[2] === '-d') {
    destroyData();
} else {
    importData();
}
