# MukopoApp 🍊

Application de gestion de **notes de frais** : soumission, validation hiérarchique, contrôle financier et remboursement.

## Rôles

| Rôle | Accès |
|------|-------|
| **Employe** | Crée/modifie ses notes de frais, suit ses remboursements |
| **Manager** | Valide ou rejette les notes de son équipe |
| **Finance** | Contrôle, décaisse (payé) et publie les rapports |
| **Admin** | Gère les utilisateurs et le journal d'audit |

## Stack

- **Frontend** : React 19 + Vite + Tailwind CSS v4 + React Router + Recharts + Axios
- **Backend** : Express 5 + MongoDB (Mongoose) + JWT + Multer (uploads)
- **Base de données** : MongoDB local (`mongodb://127.0.0.1:27017/mukopoapp`)

## Démarrage

```bash
# 1. Backend (port 5000)
cd backend
npm install
npm run seed     # crée les comptes de démonstration (voir password.text)
npm run dev

# 2. Frontend (port 5173, proxy /api -> backend)
npm install
npm run dev
```

Ouvrir http://localhost:5173 puis se connecter avec l'un des comptes seedés
(ex. `employe@mukopo.com` / `password123`).

## Scripts

| Commande | Description |
|----------|-------------|
| `npm run dev` | Serveur de développement Vite (proxy API configuré) |
| `npm run build` | Build de production |
| `npm run lint` | Vérification ESLint (frontend + backend) |
| `cd backend && npm run dev` | Backend avec nodemon |
| `cd backend && npm run seed` | (Ré)initialise les utilisateurs de démonstration |

## API (aperçu)

- `POST /api/auth/login`, `POST /api/auth/register` (auto-inscription = Employe)
- `GET|POST /api/users` (GET : Admin/Manager/Finance — POST : Admin)
- `PUT /api/users/:id` (profil : soi-même — rôle/autres : Admin)
- `PUT /api/users/:id/password`, `PUT /api/users/:id/notifications`
- `GET|POST /api/expenses`, `GET /api/expenses/myexpenses`, `GET /api/expenses/:id`
- `PUT /api/expenses/:id` (propriétaire, statut « En attente »)
- `PUT /api/expenses/:id/status` (Manager/Finance/Admin, workflow contrôlé)
- `GET /api/expenses/stats`, `GET /api/auditlogs` (Admin)
- `POST /api/upload` (justificatifs, servis sur `/uploads/...`)
