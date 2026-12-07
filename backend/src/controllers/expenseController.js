import Expense from '../models/Expense.js';
import AuditLog from '../models/AuditLog.js';

const VALID_STATUSES = ['En attente', 'Approuvée', 'Rejeté', 'Payé'];
const MAX_LIMIT = 1000;

const parsePagination = (query) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 10, 1), MAX_LIMIT);
    return { page, limit, skip: (page - 1) * limit };
};

// @desc    Create new expense
// @route   POST /api/expenses
// @access  Private
const createExpense = async (req, res) => {
    try {
        const { amount, currency, category, date, receiptUrl, description, project } = req.body;

        const numericAmount = Number(amount);

        // Validations
        if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
            return res.status(400).json({ message: 'Le montant doit être positif' });
        }
        if (!category) {
            return res.status(400).json({ message: 'La catégorie est requise' });
        }
        if (!date) {
            return res.status(400).json({ message: 'La date est requise' });
        }

        const expense = new Expense({
            userId: req.user._id,
            amount: numericAmount,
            currency: currency || 'EUR',
            category,
            date,
            receiptUrl,
            description,
            project
        });

        const createdExpense = await expense.save();

        // Log de création
        await AuditLog.create({
            action: 'CREATE_EXPENSE',
            userId: req.user._id,
            details: `Création de la dépense ${createdExpense._id} de ${numericAmount} ${currency || 'EUR'}`
        });

        res.status(201).json({
            ...createdExpense.toObject(),
            message: 'Dépense créée avec succès'
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get logged in user expenses
// @route   GET /api/expenses/myexpenses
// @access  Private
const getMyExpenses = async (req, res) => {
    try {
        const { page, limit, skip } = parsePagination(req.query);

        const expenses = await Expense.find({ userId: req.user._id })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await Expense.countDocuments({ userId: req.user._id });

        res.json({
            expenses,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
            total,
            currentPage: page
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get all expenses
// @route   GET /api/expenses
// @access  Private/Admin/Finance/Manager
const getExpenses = async (req, res) => {
    try {
        const { page, limit, skip } = parsePagination(req.query);
        const { status, category, userId } = req.query;

        // Construction du filtre
        const filter = {};
        if (status) filter.status = status;
        if (category) filter.category = category;
        if (userId) filter.userId = userId;

        const expenses = await Expense.find(filter)
            .populate('userId', 'name email role team')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const total = await Expense.countDocuments(filter);

        res.json({
            expenses,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
            total,
            currentPage: page
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get single expense (owner or privileged role)
// @route   GET /api/expenses/:id
// @access  Private
const getExpenseById = async (req, res) => {
    try {
        const expense = await Expense.findById(req.params.id)
            .populate('userId', 'name email role team')
            .populate('history.updatedBy', 'name email role');

        if (!expense) {
            return res.status(404).json({ message: 'Dépense non trouvée' });
        }

        const isOwner = expense.userId && expense.userId._id
            ? expense.userId._id.toString() === req.user._id.toString()
            : expense.userId?.toString() === req.user._id.toString();
        const isPrivileged = ['Admin', 'Finance', 'Manager'].includes(req.user.role);

        if (!isOwner && !isPrivileged) {
            return res.status(403).json({ message: 'Non autorisé' });
        }

        res.json(expense);
    } catch (error) {
        if (error.kind === 'ObjectId') {
            return res.status(404).json({ message: 'Dépense non trouvée' });
        }
        res.status(500).json({ message: error.message });
    }
};

// @desc    Update expense status
// @route   PUT /api/expenses/:id/status
// @access  Private (Admin, Finance, Manager)
const updateExpenseStatus = async (req, res) => {
    try {
        const { status, comment } = req.body;

        if (!status) {
            return res.status(400).json({ message: 'Le statut est requis' });
        }

        if (!VALID_STATUSES.includes(status)) {
            return res.status(400).json({ message: `Statut invalide. Statuts autorisés : ${VALID_STATUSES.join(', ')}` });
        }

        const expense = await Expense.findById(req.params.id);

        if (!expense) {
            return res.status(404).json({ message: 'Dépense non trouvée' });
        }

        // Ne pas permettre de modifier une dépense déjà payée
        if (expense.status === 'Payé') {
            return res.status(403).json({ message: 'Impossible de modifier une dépense déjà payée' });
        }

        // Règles de workflow :
        // - "Payé" : réservé à Finance/Admin, uniquement depuis "Approuvée"
        // - "Approuvée"/"Rejeté" : réservé à Manager/Admin (Finance peut corriger aussi)
        if (status === 'Payé') {
            if (!['Finance', 'Admin'].includes(req.user.role)) {
                return res.status(403).json({ message: 'Seul Finance ou Admin peut marquer une dépense comme payée' });
            }
            if (expense.status !== 'Approuvée') {
                return res.status(403).json({ message: 'Seule une dépense approuvée peut être payée' });
            }
        }

        if (status !== 'Payé' && expense.status === status) {
            return res.status(400).json({ message: `La dépense est déjà au statut "${status}"` });
        }

        const oldStatus = expense.status;
        expense.status = status;
        expense.history.push({
            updatedBy: req.user._id,
            status,
            comment: comment || `Statut changé de ${oldStatus} à ${status}`
        });

        const updatedExpense = await expense.save();

        // Log du changement de statut
        await AuditLog.create({
            action: 'UPDATE_STATUS',
            userId: req.user._id,
            details: `Changement de statut de ${oldStatus} à ${status} pour la dépense ${expense._id}`
        });

        res.json({
            ...updatedExpense.toObject(),
            message: 'Statut mis à jour avec succès'
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Update expense fields (by owner while pending)
// @route   PUT /api/expenses/:id
// @access  Private
const updateExpense = async (req, res) => {
    try {
        const { amount, currency, category, date, description, project } = req.body;
        const expense = await Expense.findById(req.params.id);

        if (!expense) {
            return res.status(404).json({ message: 'Dépense non trouvée' });
        }

        // Vérification de propriété
        if (expense.userId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Non autorisé' });
        }

        // Vérification que la dépense est en attente
        if (expense.status !== 'En attente') {
            return res.status(403).json({ 
                message: 'Impossible de modifier une dépense déjà traitée' 
            });
        }

        // Mise à jour conditionnelle
        if (amount !== undefined) {
            const numericAmount = Number(amount);
            if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
                return res.status(400).json({ message: 'Le montant doit être positif' });
            }
            expense.amount = numericAmount;
        }
        if (currency) expense.currency = currency;
        if (category) expense.category = category;
        if (date) expense.date = date;
        if (description !== undefined) expense.description = description;
        if (project !== undefined) expense.project = project;

        const updated = await expense.save();

        // Log de modification
        await AuditLog.create({
            action: 'UPDATE_EXPENSE',
            userId: req.user._id,
            details: `Modification de la dépense ${expense._id}`
        });

        res.json({
            ...updated.toObject(),
            message: 'Dépense modifiée avec succès'
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Delete an expense (by owner)
// @route   DELETE /api/expenses/:id
// @access  Private
const deleteExpense = async (req, res) => {
    try {
        const expense = await Expense.findById(req.params.id);
        
        if (!expense) {
            return res.status(404).json({ message: 'Dépense non trouvée' });
        }

        if (expense.userId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Non autorisé' });
        }

        // Seulement si en attente
        if (expense.status !== 'En attente') {
            return res.status(403).json({ 
                message: 'Impossible de supprimer une dépense déjà traitée' 
            });
        }

        await expense.deleteOne();

        // Log de suppression
        await AuditLog.create({
            action: 'DELETE_EXPENSE',
            userId: req.user._id,
            details: `Suppression de la dépense ${expense._id}`
        });

        res.json({ message: 'Dépense supprimée avec succès' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get expense statistics
// @route   GET /api/expenses/stats
// @access  Private
const getExpenseStats = async (req, res) => {
    try {
        const stats = await Expense.aggregate([
            { $match: { userId: req.user._id } },
            { $group: {
                _id: '$category',
                total: { $sum: '$amount' },
                count: { $sum: 1 },
                average: { $avg: '$amount' }
            }},
            { $sort: { total: -1 } }
        ]);

        const totalExpenses = await Expense.countDocuments({ userId: req.user._id });
        const totalAmount = await Expense.aggregate([
            { $match: { userId: req.user._id } },
            { $group: {
                _id: null,
                total: { $sum: '$amount' }
            }}
        ]);

        res.json({
            stats,
            totalExpenses,
            totalAmount: totalAmount.length > 0 ? totalAmount[0].total : 0
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

export { 
    createExpense, 
    getMyExpenses, 
    getExpenses, 
    getExpenseById,
    updateExpenseStatus, 
    updateExpense, 
    deleteExpense,
    getExpenseStats
};
