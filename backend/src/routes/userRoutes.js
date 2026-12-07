import express from 'express';
import {
    createUser,
    getUsers,
    getUserById,
    updateUser,
    changePassword,
    updateNotifications,
    deleteUser
} from '../controllers/userController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = express.Router();

router.route('/')
    .get(protect, authorize('Admin', 'Manager', 'Finance'), getUsers)
    .post(protect, authorize('Admin'), createUser);

// Routes spécifiques AVANT la route générique /:id
router.put('/:id/password', protect, changePassword);
router.put('/:id/notifications', protect, updateNotifications);

router.route('/:id')
    .get(protect, getUserById)
    .put(protect, updateUser) // self-service profil / Admin pour les autres
    .delete(protect, authorize('Admin'), deleteUser);

export default router;
