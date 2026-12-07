import express from 'express';
import { getAuditLogs } from '../controllers/auditController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';

const router = express.Router();

router.get('/', protect, authorize('Admin'), getAuditLogs);

export default router;
