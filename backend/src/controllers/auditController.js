import AuditLog from '../models/AuditLog.js';

// @desc    Get audit logs
// @route   GET /api/auditlogs
// @access  Private/Admin
const getAuditLogs = async (req, res) => {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 200, 1), 1000);
        const { action } = req.query;

        const filter = {};
        if (action) filter.action = action;

        const logs = await AuditLog.find(filter)
            .populate('userId', 'name email role')
            .sort({ createdAt: -1 })
            .limit(limit);

        res.json({ logs, total: logs.length });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

export { getAuditLogs };
