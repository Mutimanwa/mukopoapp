import { useState, useEffect } from 'react';
import { Shield, Loader2, AlertTriangle, RefreshCw, Activity } from 'lucide-react';
import apiClient from '../../services/api';

const TYPE_COLOR = {
  'Approbation': 'text-green-400',
  'Rejet': 'text-red-400',
  'Soumission': 'text-blue-400',
  'Paiement': 'text-[#FF6B2C]',
  'Utilisateur': 'text-cyan-400',
  'Modification': 'text-amber-400',
  'default': 'text-slate-400',
};

const TYPE_ICON = {
  'Approbation': '✅',
  'Rejet': '❌',
  'Soumission': '📤',
  'Paiement': '💰',
  'Utilisateur': '👤',
  'Modification': '✏️',
  'default': '📋',
};

function getLogType(action, details = '') {
  if (action === 'CREATE_EXPENSE') return 'Soumission';
  if (action === 'UPDATE_STATUS') {
    if (details.includes('à Approuvée')) return 'Approbation';
    if (details.includes('à Rejeté')) return 'Rejet';
    if (details.includes('à Payé')) return 'Paiement';
    return 'Modification';
  }
  if (action === 'REGISTER' || action === 'LOGIN') return 'Utilisateur';
  if (action === 'UPDATE_USER' || action === 'UPDATE_EXPENSE' || action === 'DELETE_USER' || action === 'DELETE_EXPENSE') {
    return 'Modification';
  }
  return 'Modification';
}

function getStatusFromDetails(action, details = '') {
  if (action !== 'UPDATE_STATUS') return null;
  if (details.includes('à Approuvée')) return 'Approuvée';
  if (details.includes('à Rejeté')) return 'Rejeté';
  if (details.includes('à Payé')) return 'Payé';
  if (details.includes('à En attente')) return 'En attente';
  return null;
}

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('Tous');

  const fetchLogs = async () => {
    setError(null);
    try {
      // Journal d'audit réel côté API (collection AuditLog)
      const response = await apiClient.get('/auditlogs?limit=500');
      const rawLogs = Array.isArray(response.data?.logs) ? response.data.logs : [];

      const entries = rawLogs.map((log) => {
        const type = getLogType(log.action, log.details || '');
        return {
          id: log._id,
          timestamp: new Date(log.createdAt).toLocaleString('fr-FR', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          }),
          actor: log.userId?.name || 'Système',
          action: log.details || log.action,
          type,
          category: null,
          status: getStatusFromDetails(log.action, log.details || '')
        };
      });

      setLogs(entries);
    } catch (err) {
      console.error('Erreur fetchLogs:', err);
      setError(err.response?.data?.message || "Erreur lors du chargement du journal d'audit.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Chargement initial des données (pattern standard : fetch dans un effet)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchLogs();
  }, []);

  const filteredLogs = filter === 'Tous'
    ? logs
    : logs.filter(log => log.type === filter);

  const logTypes = ['Tous', ...new Set(logs.map(log => log.type))];

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Journal d'audit</h1>
          <p className="text-slate-400 text-xs mt-1">Registre complet retraçant l'ensemble des opérations.</p>
        </div>
        <button
          onClick={() => {
            setLoading(true);
            fetchLogs();
          }}
          disabled={loading}
          className="flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white bg-[#1A263B] border border-slate-800 px-3 py-2 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Chargement...' : 'Actualiser'}
        </button>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[#111C2E] border border-slate-800/80 rounded-2xl p-4">
          <p className="text-2xl font-black text-white">{logs.length}</p>
          <p className="text-[10px] text-slate-500 font-mono">Total événements</p>
        </div>
        <div className="bg-[#111C2E] border border-slate-800/80 rounded-2xl p-4">
          <p className="text-2xl font-black text-green-400">
            {logs.filter(l => l.type === 'Approbation').length}
          </p>
          <p className="text-[10px] text-slate-500 font-mono">Approbations</p>
        </div>
        <div className="bg-[#111C2E] border border-slate-800/80 rounded-2xl p-4">
          <p className="text-2xl font-black text-red-400">
            {logs.filter(l => l.type === 'Rejet').length}
          </p>
          <p className="text-[10px] text-slate-500 font-mono">Rejets</p>
        </div>
        <div className="bg-[#111C2E] border border-slate-800/80 rounded-2xl p-4">
          <p className="text-2xl font-black text-[#FF6B2C]">
            {logs.filter(l => l.type === 'Paiement').length}
          </p>
          <p className="text-[10px] text-slate-500 font-mono">Paiements</p>
        </div>
      </div>

      {/* Filtres */}
      <div className="bg-[#111C2E] border border-slate-800/80 rounded-2xl p-4">
        <div className="flex flex-wrap gap-2">
          {logTypes.map(type => (
            <button
              key={type}
              onClick={() => setFilter(type)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${filter === type
                  ? 'bg-[#FF6B2C] text-white border-transparent'
                  : 'bg-[#1A263B] text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
            >
              {type === 'Tous' ? '📋 Tous' : `${TYPE_ICON[type] || '📋'} ${type}`}
            </button>
          ))}
          <span className="ml-auto text-[10px] text-slate-500 font-mono flex items-center gap-1">
            <Activity size={12} /> {filteredLogs.length} entrées
          </span>
        </div>
      </div>

      {/* Liste des logs */}
      <div className="bg-[#111C2E] border border-slate-800/80 rounded-2xl overflow-hidden font-mono text-[11px]">
        <div className="p-4 bg-[#0B131F]/30 border-b border-slate-800 text-slate-500 uppercase tracking-wider font-bold flex items-center gap-2">
          <Shield size={14} className="text-[#FF6B2C]" />
          Flux d'événements
        </div>

        <div className="p-4 space-y-3.5 divide-y divide-slate-800/40 max-h-[60vh] overflow-y-auto">
          {loading ? (
            <div className="py-8 text-center text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="animate-spin" size={14} /> Chargement...
            </div>
          ) : error ? (
            <div className="py-8 text-center text-red-400 flex items-center justify-center gap-2">
              <AlertTriangle size={14} /> {error}
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="py-8 text-center text-slate-500">
              <Shield size={24} className="mx-auto text-slate-700 mb-2" />
              Aucun événement enregistré.
            </div>
          ) : (
            filteredLogs.map((log) => {
              const colorClass = TYPE_COLOR[log.type] || TYPE_COLOR.default;
              const icon = TYPE_ICON[log.type] || '📋';
              return (
                <div key={log.id} className="flex items-start justify-between gap-4 pt-3 first:pt-0 hover:bg-[#0B131F]/20 -mx-2 px-2 py-2 rounded-xl transition-colors">
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[#FF6B2C] font-bold">{icon}</span>
                      <span className="text-slate-500 font-bold text-[10px]">[{log.timestamp}]</span>
                      <span className="text-[#FF6B2C] font-bold text-xs">{log.actor}</span>
                      <span className="text-slate-400 text-xs">:</span>
                      <span className="text-slate-200 text-xs">{log.action}</span>
                    </div>
                    {log.category && (
                      <div className="text-[9px] text-slate-600 font-mono flex items-center gap-2">
                        <span>Catégorie: {log.category}</span>
                        {log.status && (
                          <span className={`px-1.5 py-0.5 rounded ${log.status === 'Approuvée' ? 'bg-green-500/10 text-green-400' :
                              log.status === 'Rejeté' ? 'bg-red-500/10 text-red-400' :
                              log.status === 'Payé' ? 'bg-blue-500/10 text-blue-400' :
                              'bg-amber-500/10 text-amber-400'
                            }`}>
                            {log.status}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <span className={`text-[10px] uppercase font-bold tracking-wider shrink-0 ${colorClass}`}>
                    {log.type}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}