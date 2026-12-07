import express from 'express';
import { 
    createExpense, 
    getMyExpenses, 
    getExpenses, 
    getExpenseById,
    updateExpenseStatus, 
    updateExpense, 
    deleteExpense,
    getExpenseStats 
} from '../controllers/expenseController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = express.Router();

// Routes spécifiques AVANT la route générique /:id
router.route('/')
    .post(protect, createExpense)
    .get(protect, authorize('Admin', 'Finance', 'Manager'), getExpenses);

router.route('/myexpenses')
    .get(protect, getMyExpenses);

router.route('/stats')
    .get(protect, getExpenseStats);

router.route('/:id/status')
    .put(protect, authorize('Admin', 'Finance', 'Manager'), updateExpenseStatus);

router.route('/:id')
    .get(protect, getExpenseById)
    .put(protect, updateExpense)
    .delete(protect, deleteExpense);

export default router;
