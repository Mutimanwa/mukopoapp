import { useState, useEffect } from 'react';
import { ShieldCheck, Search, AlertTriangle, CheckCircle, FileSpreadsheet, ShieldAlert, Loader2, Eye } from 'lucide-react';
import apiClient from '../../services/api';
import { extractData } from '../../utils/dataHelpers';

// Dériver un statut d'audit à partir d'une vraie note de frais
function auditExpense(exp) {
  const hasReceipt = !!exp.receiptUrl;

  if (exp.status === 'Rejeté') {
    return {
      status: 'Anomalie',
      note: 'Note rejetée lors de la validation — pièce à corriger',
    };
  }
  if (!hasReceipt) {
    return {
      status: 'Anomalie',
      note: 'Aucun justificatif joint à la note',
    };
  }
  if (exp.status === 'En attente') {
    return {
      status: 'Attention',
      note: 'Justificatif présent, contrôle en attente de validation',
    };
  }
  return {
    status: 'Conforme',
    note: 'Justificatif présent et note validée',
  };
}

export default function AuditingExpenses() {
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('Tous');
  const [audits, setAudits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchExpenses = async () => {
      try {
        const { data } = await apiClient.get('/expenses?limit=1000');
        const expenses = extractData(data);

        if (!Array.isArray(expenses)) {
          setError('Format de données invalide.');
          return;
        }

        setAudits(
          expenses.map((exp) => {
            const audit = auditExpense(exp);
            return {
              id: `NDF-${String(exp._id).slice(-6).toUpperCase()}`,
              employee: exp.userId?.name || 'Inconnu',
              category: exp.category || 'Non catégorisé',
              rawAmount: Number(exp.amount || 0),
              hasReceipt: !!exp.receiptUrl,
              noteStatus: exp.status || 'En attente',
              ...audit,
              expenseId: exp._id,
            };
          })
        );
      } catch (err) {
        console.error(err);
        setError(err.response?.data?.message || 'Impossible de charger les notes à auditer.');
      } finally {
        setLoading(false);
      }
    };
    fetchExpenses();
  }, []);

  const filteredAudits = audits.filter((row) => {
    const matchesSearch =
      row.employee.toLowerCase().includes(search.toLowerCase()) ||
      row.id.toLowerCase().includes(search.toLowerCase()) ||
      row.note.toLowerCase().includes(search.toLowerCase()) ||
      row.category.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = selectedStatus === 'Tous' || row.status === selectedStatus;
    return matchesSearch && matchesStatus;
  });

  // KPIs calculés sur les vraies données
  const totalAudited = audits.reduce((sum, row) => sum + row.rawAmount, 0);
  const conformeCount = audits.filter((row) => row.status === 'Conforme').length;
  const alerteCount = audits.filter((row) => row.status !== 'Conforme').length;
  const conformityRate = audits.length > 0 ? (conformeCount / audits.length) * 100 : 0;

  return (
    <div className="space-y-8 animate-fade-in">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Contrôle de conformité et audit</h1>
          <p className="text-slate-400 text-xs mt-1">Vérification des justificatifs et du statut de chaque note de frais soumise.</p>
        </div>
      </div>

      {/* Cartes KPI */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-muko-card border border-slate-800/80 rounded-2xl p-5 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-mono uppercase text-slate-500 font-bold tracking-wider">Taux de conformité</span>
            <p className="text-xl font-black text-green-400 font-mono">
              {loading ? '...' : `${conformityRate.toFixed(1)} %`}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-green-500/10 border border-green-500/15 text-green-400 flex items-center justify-center">
            <ShieldCheck size={18} />
          </div>
        </div>

        <div className="bg-muko-card border border-slate-800/80 rounded-2xl p-5 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-mono uppercase text-slate-500 font-bold tracking-wider">Alertes détectées</span>
            <p className="text-xl font-black text-red-400 font-mono">
              {loading ? '...' : `${alerteCount} anomalie${alerteCount > 1 ? 's' : ''}`}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/15 text-red-400 flex items-center justify-center">
            <ShieldAlert size={18} />
          </div>
        </div>

        <div className="bg-muko-card border border-slate-800/80 rounded-2xl p-5 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-mono uppercase text-slate-500 font-bold tracking-wider">Total audité</span>
            <p className="text-xl font-black text-white font-mono">
              {loading ? '...' : `${totalAudited.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €`}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/15 text-blue-400 flex items-center justify-center">
            <FileSpreadsheet size={18} />
          </div>
        </div>
      </div>

      {/* Filtres et recherche */}
      <div className="bg-muko-card border border-slate-800/80 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="relative w-full md:w-80">
            <Search size={14} className="absolute left-4 top-3.5 text-slate-500" />
            <input
              type="text"
              placeholder="Rechercher par collaborateur, note..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#1A263B] text-slate-200 text-xs pl-10 pr-4 py-3 rounded-xl border border-slate-800 outline-none focus:border-muko-orange/50 transition-colors"
            />
          </div>

          <div className="flex flex-wrap gap-2 w-full md:w-auto">
            {['Tous', 'Conforme', 'Attention', 'Anomalie'].map((status) => (
              <button
                key={status}
                onClick={() => setSelectedStatus(status)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  selectedStatus === status
                    ? 'bg-muko-orange text-white border-transparent'
                    : 'bg-[#1A263B] text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {/* Tableau */}
        <div className="overflow-x-auto pt-2">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] font-mono text-slate-500 uppercase">
                <th className="pb-3 px-4">Dossier NDF</th>
                <th className="pb-3 px-4">Salarié</th>
                <th className="pb-3 px-4">Catégorie</th>
                <th className="pb-3 px-4">Montant</th>
                <th className="pb-3 px-4">Statut note</th>
                <th className="pb-3 px-4">Observations d'Audit</th>
                <th className="pb-3 px-4 text-right">Audit</th>
              </tr>
            </thead>
            <tbody className="text-slate-300 divide-y divide-slate-800/40 text-xs">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-500">
                    <Loader2 className="inline-block animate-spin mr-2" size={16} /> Chargement des notes...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-red-400">
                    <AlertTriangle className="inline-block mr-2" size={16} /> {error}
                  </td>
                </tr>
              ) : filteredAudits.length > 0 ? (
                filteredAudits.map((node) => (
                  <tr key={node.expenseId} className="hover:bg-[#0B131F]/30 transition-colors">
                    <td className="py-4 px-4 font-mono text-[#FF6B2C] font-bold">{node.id}</td>
                    <td className="py-4 px-4 font-semibold text-white">{node.employee}</td>
                    <td className="py-4 px-4 text-slate-400">{node.category}</td>
                    <td className="py-4 px-4 font-mono">{node.rawAmount.toFixed(2)} €</td>
                    <td className="py-4 px-4 text-slate-400">{node.noteStatus}</td>
                    <td className="py-4 px-4 text-slate-400 max-w-xs truncate" title={node.note}>{node.note}</td>
                    <td className="py-4 px-4 text-right">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] border px-2 py-0.5 rounded-md font-semibold ${
                          node.status === 'Conforme'
                            ? 'bg-green-500/10 text-green-400 border-green-500/20'
                            : node.status === 'Attention'
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                              : 'bg-red-500/10 text-red-400 border-red-500/20'
                        }`}
                      >
                        {node.status === 'Conforme' ? <CheckCircle size={10} /> : <AlertTriangle size={10} />}
                        {node.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-500 font-medium">
                    Aucune ligne d'audit ne correspond à vos critères.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {!loading && !error && audits.length > 0 && (
          <div className="pt-2 border-t border-slate-800/60 text-[10px] text-slate-500 font-mono flex items-center gap-2">
            <Eye size={12} /> {filteredAudits.length} note{filteredAudits.length > 1 ? 's' : ''} affichée{filteredAudits.length > 1 ? 's' : ''} sur {audits.length}
          </div>
        )}
      </div>
    </div>
  );
}
