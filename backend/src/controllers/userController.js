import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import Expense from '../models/Expense.js';

const ROLES = ['Admin', 'Manager', 'Finance', 'Employe'];

// @desc    Create a user (Admin only - used by the admin user form)
// @route   POST /api/users
// @access  Private/Admin
const createUser = async (req, res) => {
    try {
        const { name, email, password, role, team } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Nom, email et mot de passe requis' });
        }

        if (password.length < 6) {
            return res.status(400).json({ message: 'Le mot de passe doit faire au moins 6 caractères' });
        }

        if (role && !ROLES.includes(role)) {
            return res.status(400).json({ message: `Rôle invalide. Rôles autorisés : ${ROLES.join(', ')}` });
        }

        const normalizedEmail = email.toLowerCase();
        const userExists = await User.findOne({ email: normalizedEmail });
        if (userExists) {
            return res.status(400).json({ message: 'Un utilisateur avec cet email existe déjà' });
        }

        const user = await User.create({
            name,
            email: normalizedEmail,
            password,
            role: role || 'Employe',
            team,
        });

        await AuditLog.create({
            action: 'REGISTER',
            userId: req.user._id,
            details: `Création de l'utilisateur ${user.email} [${user.role}] par ${req.user.email}`,
        });

        res.status(201).json({
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            team: user.team,
            message: 'Utilisateur créé avec succès',
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get all users
// @route   GET /api/users
// @access  Private/Admin or Manager or Finance
const getUsers = async (req, res) => {
    try {
        const users = await User.find({}).select('-password').sort({ createdAt: -1 });
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get user profile/details
// @route   GET /api/users/:id
// @access  Private
const getUserById = async (req, res) => {
    try {
        const user = await User.findById(req.params.id).select('-password');
        if (user) {
            // Récupérer les statistiques des dépenses de l'utilisateur
            const expenseCount = await Expense.countDocuments({ userId: user._id });
            const expenseTotal = await Expense.aggregate([
                { $match: { userId: user._id } },
                { $group: { _id: null, total: { $sum: '$amount' } } }
            ]);

            res.json({
                ...user.toObject(),
                stats: {
                    totalExpenses: expenseCount,
                    totalAmount: expenseTotal.length > 0 ? expenseTotal[0].total : 0
                }
            });
        } else {
            res.status(404).json({ message: 'Utilisateur non trouvé' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Update user (self-service for profile, Admin for role/others)
// @route   PUT /api/users/:id
// @access  Private (own profile) / Admin (any user)
const updateUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({ message: 'Utilisateur non trouvé' });
        }

        const isSelf = user._id.toString() === req.user._id.toString();
        const isAdmin = req.user.role === 'Admin';

        // Un utilisateur ne peut modifier que son propre profil ;
        // modifier un autre compte (ou son rôle) est réservé aux Admins.
        if (!isSelf && !isAdmin) {
            return res.status(403).json({ message: 'Non autorisé' });
        }

        const oldData = {
            name: user.name,
            email: user.email,
            role: user.role,
            team: user.team
        };

        if (req.body.name) user.name = req.body.name;
        if (req.body.email) {
            const normalizedEmail = req.body.email.toLowerCase();
            if (normalizedEmail !== user.email) {
                const emailTaken = await User.findOne({ email: normalizedEmail });
                if (emailTaken) {
                    return res.status(400).json({ message: 'Cet email est déjà utilisé' });
                }
            }
            user.email = normalizedEmail;
        }
        if (req.body.team !== undefined) user.team = req.body.team;

        // Seul un Admin peut changer un rôle
        if (req.body.role && isAdmin) {
            if (!ROLES.includes(req.body.role)) {
                return res.status(400).json({ message: `Rôle invalide. Rôles autorisés : ${ROLES.join(', ')}` });
            }
            user.role = req.body.role;
        }

        const updatedUser = await user.save();

        // Log de modification
        await AuditLog.create({
            action: 'UPDATE_USER',
            userId: req.user._id,
            details: `Modification de l'utilisateur ${user.email}. Ancien: ${JSON.stringify(oldData)}`
        });

        res.json({
            _id: updatedUser._id,
            name: updatedUser.name,
            email: updatedUser.email,
            role: updatedUser.role,
            team: updatedUser.team,
            notifications: updatedUser.notifications,
            message: 'Utilisateur mis à jour avec succès'
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Change own password
// @route   PUT /api/users/:id/password
// @access  Private (own account only)
const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (req.params.id !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Vous ne pouvez modifier que votre propre mot de passe' });
        }

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ message: 'Mot de passe actuel et nouveau mot de passe requis' });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({ message: 'Le nouveau mot de passe doit faire au moins 6 caractères' });
        }

        const user = await User.findById(req.user._id).select('+password');
        const isPasswordValid = await user.matchPassword(currentPassword);

        if (!isPasswordValid) {
            return res.status(401).json({ message: 'Mot de passe actuel incorrect' });
        }

        user.password = newPassword;
        await user.save();

        await AuditLog.create({
            action: 'UPDATE_USER',
            userId: req.user._id,
            details: `Changement de mot de passe de ${user.email}`,
        });

        res.json({ message: 'Mot de passe mis à jour avec succès' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Update own notification preferences
// @route   PUT /api/users/:id/notifications
// @access  Private (own account only)
const updateNotifications = async (req, res) => {
    try {
        if (req.params.id !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Non autorisé' });
        }

        const { weeklyReports, thresholdAlerts, refundRequests, expenseApprovals } = req.body;

        const user = await User.findById(req.user._id);
        user.notifications = {
            weeklyReports: !!weeklyReports,
            thresholdAlerts: !!thresholdAlerts,
            refundRequests: !!refundRequests,
            expenseApprovals: !!expenseApprovals,
        };
        await user.save();

        res.json({
            notifications: user.notifications,
            message: 'Préférences enregistrées',
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Delete user
// @route   DELETE /api/users/:id
// @access  Private/Admin
const deleteUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        
        if (!user) {
            return res.status(404).json({ message: 'Utilisateur non trouvé' });
        }

        // Empêcher la suppression de son propre compte
        if (user._id.toString() === req.user._id.toString()) {
            return res.status(403).json({ message: 'Impossible de supprimer son propre compte' });
        }

        // Compter les dépenses AVANT suppression (pour le log d'audit)
        const expenseCount = await Expense.countDocuments({ userId: user._id });

        // Supprimer toutes les dépenses de l'utilisateur
        await Expense.deleteMany({ userId: user._id });

        await User.deleteOne({ _id: user._id });

        // Log de suppression
        await AuditLog.create({
            action: 'DELETE_USER',
            userId: req.user._id,
            details: `Suppression de l'utilisateur ${user.email} et de ses ${expenseCount} dépenses`
        });

        res.json({ message: 'Utilisateur et ses dépenses supprimés avec succès' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

export { createUser, getUsers, getUserById, updateUser, changePassword, updateNotifications, deleteUser };
