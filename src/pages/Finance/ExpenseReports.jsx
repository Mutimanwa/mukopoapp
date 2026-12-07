import { useState, useEffect } from 'react';
import { FileText, BarChart3, Loader2, AlertTriangle } from 'lucide-react';
import apiClient from '../../services/api';
import { extractData } from '../../utils/dataHelpers';
import { downloadCsv, toCsvRows } from '../../utils/exportCsv';

const EXPENSE_COLUMNS = [
  { key: '_id', label: 'Référence', map: (e) => `NDF-${String(e._id).slice(-6).toUpperCase()}` },
  { key: 'date', label: 'Date', map: (e) => new Date(e.date).toLocaleDateString('fr-FR') },
  { key: 'name', label: 'Collaborateur', map: (e) => e.userId?.name || 'Inconnu' },
  { key: 'email', label: 'Email', map: (e) => e.userId?.email || '' },
  { key: 'category', label: 'Catégorie' },
  { key: 'project', label: 'Projet', map: (e) => e.project || 'Général' },
  { key: 'amount', label: 'Montant', map: (e) => (Number(e.amount) || 0).toFixed(2) },
  { key: 'currency', label: 'Devise' },
  { key: 'status', label: 'Statut' },
  { key: 'description', label: 'Description' },
];

export default function ExpenseReports() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchExpenses = async () => {
      try {
        const { data } = await apiClient.get('/expenses?limit=1000');
        const rows = extractData(data);
        if (Array.isArray(rows)) {
          setExpenses(rows);
        } else {
          setError('Format de données invalide.');
        }
      } catch (err) {
        console.error(err);
        setError(err.response?.data?.message || 'Impossible de charger les dépenses.');
      } finally {
        setLoading(false);
      }
    };
    fetchExpenses();
  }, []);

  // Export 1 : livre complet des dépenses
  const handleExportFull = () => {
    downloadCsv(`livre-depenses-${new Date().toISOString().slice(0, 10)}.csv`, toCsvRows(expenses, EXPENSE_COLUMNS));
  };

  // Export 2 : synthèse mensuelle (mois, nombre, total, payé, en attente)
  const handleExportMonthly = () => {
    const byMonth = {};
    expenses.forEach((e) => {
      const key = new Date(e.date).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
      if (!byMonth[key]) byMonth[key] = { count: 0, total: 0, paid: 0, pending: 0 };
      byMonth[key].count += 1;
      byMonth[key].total += Number(e.amount) || 0;
      if (e.status === 'Payé') byMonth[key].paid += Number(e.amount) || 0;
      if (e.status === 'En attente' || e.status === 'Approuvée') byMonth[key].pending += Number(e.amount) || 0;
    });

    const rows = [
      ['Période', 'Nombre de notes', 'Total (€)', 'Déjà payé (€)', 'En attente ou approuvé (€)'],
      ...Object.entries(byMonth).map(([month, v]) => [
        month,
        v.count,
        v.total.toFixed(2),
        v.paid.toFixed(2),
        v.pending.toFixed(2),
      ]),
    ];
    downloadCsv(`synthese-remboursements-${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500 gap-2">
        <Loader2 className="animate-spin" size={20} /> Chargement des rapports...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64 text-red-400 gap-2">
        <AlertTriangle size={20} /> {error}
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Rapports & Clôtures comptables</h1>
        <p className="text-slate-400 text-xs mt-1">Compilez et exportez les rapports périodiques consolidés pour la liasse fiscale.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-muko-card border border-slate-800/80 rounded-2xl p-6 space-y-4">
          <div className="w-9 h-9 bg-muko-orange/10 text-muko-orange rounded-xl flex items-center justify-center border border-muko-orange/10"><BarChart3 size={16} /></div>
          <div>
            <h4 className="text-xs font-bold text-white">Livre des Dépenses consolidées</h4>
            <p className="text-[11px] text-slate-500 mt-1">
              Export complet ({expenses.length} note{expenses.length > 1 ? 's' : ''}) regroupant l'ensemble des dépenses par collaborateur, projet et statut.
            </p>
          </div>
          <div className="flex gap-2 pt-2">
            <button
              onClick={handleExportFull}
              className="text-[11px] font-bold text-white bg-muko-orange/10 hover:bg-muko-orange/20 border border-muko-orange/20 py-2 px-4 rounded-lg transition-colors cursor-pointer"
            >
              Export .CSV (Excel)
            </button>
          </div>
        </div>

        <div className="bg-muko-card border border-slate-800/80 rounded-2xl p-6 space-y-4">
          <div className="w-9 h-9 bg-green-500/10 text-green-400 rounded-xl flex items-center justify-center border border-green-500/10"><FileText size={16} /></div>
          <div>
            <h4 className="text-xs font-bold text-white">Synthèse des Remboursements mensuels</h4>
            <p className="text-[11px] text-slate-500 mt-1">Tableau analytique récapitulant les sommes décaissées et en attente, mois par mois.</p>
          </div>
          <div className="flex gap-2 pt-2">
            <button
              onClick={handleExportMonthly}
              className="text-[11px] font-bold text-white bg-green-500/10 hover:bg-green-500/20 border border-green-500/20 py-2 px-4 rounded-lg transition-colors cursor-pointer"
            >
              Export .CSV (Excel)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
