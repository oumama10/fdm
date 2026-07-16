import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ClipboardList,
  FileText,
  RotateCcw,
  Plus,
  Activity,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
  Eye,
  TrendingUp,
  FileSignature,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

import { getDemandes } from '../../api/requests';
import { getDecharges } from '../../api/decharge';
import { getRetours } from '../../api/returns';
import { useAuthStore } from '../../store/authStore';

const PIE_COLORS = ['#3B82F6', '#F59E0B', '#EF4444', '#10B981'];

const URGENCE_BADGES = {
  normal: { label: 'Normal', bg: 'bg-gray-50', text: 'text-gray-600 border border-gray-100' },
  moyen: { label: 'Moyen', bg: 'bg-amber-50', text: 'text-amber-600 border border-amber-100' },
  urgent: { label: 'Urgent', bg: 'bg-red-50', text: 'text-red-600 border border-red-100' },
};

const STATUT_BADGES = {
  en_cours:    { label: 'En cours',    bg: 'bg-blue-50',   text: 'text-blue-600 border border-blue-100'   },
  traite:      { label: 'Traité',      bg: 'bg-green-50',  text: 'text-green-600 border border-green-100'  },
  en_instance: { label: 'En instance', bg: 'bg-amber-50', text: 'text-amber-600 border border-amber-100' },
  refuse:      { label: 'Refusé',      bg: 'bg-red-50',    text: 'text-red-600 border border-red-100'    },
};

function pick(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

function PremiumKpiCard({ label, value, icon: Icon, indicatorColor = '#3B82F6', percent = 70, onClick }) {
  return (
    <div
      onClick={onClick}
      className="group relative cursor-pointer overflow-hidden rounded-[20px] border border-gray-100 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_30px_rgba(0,0,0,0.04)]"
    >
      <div 
        className="absolute top-0 left-0 right-0 h-[3px] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ backgroundColor: indicatorColor }}
      />
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-bold text-gray-400 uppercase tracking-wider">{label}</span>
        {Icon && (
          <div 
            className="flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-300 group-hover:scale-105"
            style={{ color: indicatorColor, backgroundColor: `${indicatorColor}0D` }}
          >
            <Icon size={18} />
          </div>
        )}
      </div>
      <div className="mt-4 flex items-baseline gap-2">
        <span className="font-bricolage text-[28px] font-extrabold tracking-tight text-gray-900 leading-none">
          {value}
        </span>
      </div>
      <div className="mt-5">
        <div className="h-1.5 w-full rounded-full bg-gray-100">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${percent}%`, backgroundColor: indicatorColor }}
          />
        </div>
        <div className="mt-2 flex justify-between text-[10px] text-gray-400 font-bold tracking-tight">
          <span>0%</span>
          <span>{percent}%</span>
          <span>100%</span>
        </div>
      </div>
    </div>
  );
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white/95 backdrop-blur-md border border-gray-100 rounded-xl p-3 shadow-lg min-w-[140px]">
      {label && <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-2">{label}</div>}
      {payload.map((p) => (
        <div key={p.name} className="flex items-center justify-between gap-4 py-0.5">
          <span className="text-[12px] text-gray-500 font-medium">Demandes</span>
          <span className="text-[12px] font-bold" style={{ color: p.color }}>{p.value}</span>
        </div>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const prenom = pick(user?.first_name, user?.firstName, user?.nom_complet, user?.nomComplet, 'Chef');

  // Queries
  const demandesQuery = useQuery({
    queryKey: ['chef', 'demandes', 'dashboard'],
    queryFn: getDemandes,
    staleTime: 30000,
  });

  const dechargesQuery = useQuery({
    queryKey: ['decharge', 'chef-list', 'dashboard'],
    queryFn: getDecharges,
    staleTime: 30000,
  });

  const retoursQuery = useQuery({
    queryKey: ['chef', 'retours', 'dashboard'],
    queryFn: getRetours,
    staleTime: 30000,
  });

  // Calculate Metrics
  const demandesRaw = demandesQuery.data?.data?.results ?? demandesQuery.data?.data ?? [];
  const dechargesRaw = dechargesQuery.data?.data || [];
  const retoursRaw = retoursQuery.data?.data?.results ?? retoursQuery.data?.data ?? [];

  const demandesEnCoursCount = demandesRaw.filter(d => d.statut === 'en_cours' || d.statut === 'en_instance').length;
  const demandesTraiteesCount = demandesRaw.filter(d => d.statut === 'traite').length;
  const dechargesASignerCount = dechargesRaw.filter(r => (r.statutSignature ?? r.statut_signature) === 'non_signe' || (r.statutSignature ?? r.statut_signature) === 'en_attente').length;
  const retoursCount = retoursRaw.length;

  const pctEnCours = demandesRaw.length > 0 ? Math.round((demandesEnCoursCount / demandesRaw.length) * 100) : 0;
  const pctTraitees = demandesRaw.length > 0 ? Math.round((demandesTraiteesCount / demandesRaw.length) * 100) : 0;
  const pctDecharges = dechargesRaw.length > 0 ? Math.round((dechargesASignerCount / dechargesRaw.length) * 100) : 0;
  const pctRetours = retoursRaw.length > 0 ? 100 : 0;

  // Chart Data: Monthly Requests
  const chartData = useMemo(() => {
    const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
    const counts = Array(12).fill(0);
    
    demandesRaw.forEach((d) => {
      const dateStr = d.dateDemande ?? d.date_demande;
      if (dateStr) {
        const month = new Date(dateStr).getMonth();
        counts[month]++;
      }
    });

    return months.map((m, idx) => ({
      mois: m,
      count: counts[idx],
    }));
  }, [demandesRaw]);

  // Urgency distribution donut chart
  const urgencyData = useMemo(() => {
    const urgencies = { normal: 0, moyen: 0, urgent: 0 };
    demandesRaw.forEach((d) => {
      const u = d.urgence ?? 'normal';
      if (urgencies[u] !== undefined) {
        urgencies[u]++;
      }
    });
    return [
      { name: 'Normal', value: urgencies.normal },
      { name: 'Moyen', value: urgencies.moyen },
      { name: 'Urgent', value: urgencies.urgent },
    ].filter(item => item.value > 0);
  }, [demandesRaw]);

  // Recent Activity Feed
  const recentActivities = useMemo(() => {
    const list = [];
    demandesRaw.slice(0, 3).forEach((d) => {
      const date = d.dateDemande ?? d.date_demande;
      list.push({
        id: `dem-${d.idDemande ?? d.id_demande}`,
        title: `Demande #${d.idDemande ?? d.id_demande}`,
        description: `Statut: ${STATUT_BADGES[d.statut]?.label || d.statut} · Urgence: ${d.urgence}`,
        timestamp: date,
        type: 'demande',
      });
    });
    retoursRaw.slice(0, 2).forEach((r) => {
      const date = r.dateRetour ?? r.date_retour;
      list.push({
        id: `ret-${r.idRetour ?? r.id_retour}`,
        title: `Retour soumis`,
        description: `Ressource: ${r.ressource?.designation || '—'} · Motif: ${r.motifRetour ?? r.motif_retour}`,
        timestamp: date,
        type: 'retour',
      });
    });
    return [...list].sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0)).slice(0, 5);
  }, [demandesRaw, retoursRaw]);

  const kpis = [
    { label: 'Demandes en cours', value: demandesEnCoursCount, icon: ClipboardList, color: '#3B82F6', percent: pctEnCours, link: '/chef/demandes' },
    { label: 'Demandes Traitées', value: demandesTraiteesCount, icon: CheckCircle, color: '#10B981', percent: pctTraitees, link: '/chef/demandes' },
    { label: 'Décharges à signer', value: dechargesASignerCount, icon: FileSignature, color: '#8B5CF6', percent: pctDecharges, link: '/chef/decharges' },
    { label: 'Retours soumis', value: retoursCount, icon: RotateCcw, color: '#F59E0B', percent: pctRetours, link: '/chef/retours' },
  ];

  return (
    <div className="grid gap-6 rounded-[28px] bg-transparent">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white border border-gray-100 rounded-[20px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
        <div>
          <h2 className="font-bricolage text-[16px] font-bold text-gray-900">Espace Chef de Service</h2>
          <p className="text-[12px] text-gray-400 mt-1">Gérez les demandes de matériel de votre équipe et signez vos décharges.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => navigate('/chef/retours?create=true')}
            className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2 text-[12px] font-bold text-gray-700 shadow-sm transition-all hover:bg-gray-50"
          >
            <Plus size={15} />
            Soumettre un retour
          </button>
          <button
            onClick={() => navigate('/chef/demandes?create=true')}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-[12px] font-bold text-white shadow-sm transition-all hover:bg-blue-700"
          >
            <Plus size={15} />
            Nouvelle Demande
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {demandesQuery.isLoading || dechargesQuery.isLoading
          ? Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="relative overflow-hidden rounded-[20px] border border-gray-100 bg-white p-6 shadow-sm animate-pulse h-36" />
            ))
          : kpis.map((kpi) => (
              <PremiumKpiCard
                key={kpi.label}
                label={kpi.label}
                value={kpi.value}
                icon={kpi.icon}
                indicatorColor={kpi.color}
                percent={kpi.percent}
                onClick={() => navigate(kpi.link)}
              />
            ))}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(320px,0.9fr)]">
        {/* Requests Chart */}
        <div className="rounded-[20px] border border-gray-100 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
          <div className="mb-4">
            <h3 className="font-bricolage text-[15px] font-bold text-gray-900">Statistiques des Demandes</h3>
            <p className="text-[11px] text-gray-400 mt-0.5">Nombre mensuel de demandes soumises par votre service</p>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -24, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="rgba(0,0,0,0.03)" />
              <XAxis dataKey="mois" tick={{ fontSize: 10, fill: '#9CA3AF', fontWeight: 600 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#9CA3AF', fontWeight: 600 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(59, 130, 246, 0.02)' }} />
              <Bar dataKey="count" fill="#3B82F6" radius={[4, 4, 0, 0]} barSize={14} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Urgency Donut */}
        <div className="rounded-[20px] border border-gray-100 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)] flex flex-col justify-between">
          <h3 className="font-bricolage text-[14px] font-bold text-gray-900">Priorité des Demandes</h3>
          {urgencyData.length > 0 ? (
            <>
              <div className="relative h-[140px] flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={urgencyData}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={60}
                      dataKey="value"
                      paddingAngle={3}
                    >
                      {urgencyData.map((entry, index) => (
                        <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} style={{ outline: 'none' }} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute text-center flex flex-col justify-center items-center pointer-events-none">
                  <span className="font-bricolage text-[20px] font-extrabold text-gray-900 leading-none">
                    {urgencyData.reduce((acc, curr) => acc + curr.value, 0)}
                  </span>
                  <span className="text-[9px] text-gray-400 uppercase font-bold tracking-wider mt-1">Total</span>
                </div>
              </div>
              <div className="flex flex-col gap-2 mt-4">
                {urgencyData.map((entry, index) => (
                  <div key={index} className="flex items-center justify-between text-[11px] font-semibold">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} />
                      <span className="text-gray-500">{entry.name}</span>
                    </div>
                    <span className="text-gray-900">{entry.value}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex h-[140px] items-center justify-center rounded-[20px] bg-gray-50 text-[12px] text-gray-400">
              Aucune donnée disponible
            </div>
          )}
        </div>
      </div>

      {/* Bottom Section: Tables & Feeds */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Recent Requests Table */}
        <div className="overflow-hidden rounded-[20px] border border-gray-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.015)] xl:col-span-2">
          <div className="flex items-center justify-between border-b border-gray-50 px-6 py-4">
            <h3 className="font-bricolage text-[14px] font-bold text-gray-900">Demandes récentes</h3>
            <button
              onClick={() => navigate('/chef/demandes')}
              className="flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-700 transition-colors"
            >
              Voir tout <ArrowRight size={12} />
            </button>
          </div>
          {demandesQuery.isLoading ? (
            <div className="p-6 h-48 bg-gray-50 animate-pulse rounded-b-xl" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/75 border-b border-gray-100">
                    {['Référence', 'Urgence', 'Statut', 'Date', 'Action'].map((h) => (
                      <th key={h} className="px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-gray-400">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {demandesRaw.slice(0, 4).length > 0 ? (
                    demandesRaw.slice(0, 4).map((d) => (
                      <tr key={d.idDemande ?? d.id_demande} onClick={() => navigate(`/chef/demandes/${d.idDemande ?? d.id_demande}`)} className="cursor-pointer hover:bg-gray-50/50 transition-colors">
                        <td className="px-6 py-4 font-jetbrains text-[12px] font-bold text-gray-500">#{d.idDemande ?? d.id_demande}</td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${URGENCE_BADGES[d.urgence]?.text || ''} ${URGENCE_BADGES[d.urgence]?.bg || ''}`}>
                            {URGENCE_BADGES[d.urgence]?.label || d.urgence}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUT_BADGES[d.statut]?.text || ''} ${STATUT_BADGES[d.statut]?.bg || ''}`}>
                            {STATUT_BADGES[d.statut]?.label || d.statut}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-[12px] font-semibold text-gray-400">
                          {new Date(d.dateDemande ?? d.date_demande).toLocaleDateString('fr-FR')}
                        </td>
                        <td className="px-6 py-4">
                          <button style={{ border: 'none', background: 'none', cursor: 'pointer' }} className="text-gray-400 hover:text-blue-500">
                            <Eye size={14} />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-[12px] text-gray-400">Aucune demande soumise</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Activity Feed */}
        <div className="overflow-hidden rounded-[20px] border border-gray-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
          <div className="flex items-center justify-between border-b border-gray-50 px-6 py-4">
            <h3 className="font-bricolage text-[14px] font-bold text-gray-900">Activité récente</h3>
            <Activity size={15} className="text-gray-400" />
          </div>
          <div className="divide-y divide-gray-50">
            {recentActivities.length > 0 ? (
              recentActivities.map((act) => (
                <div key={act.id} className="px-6 py-3.5 hover:bg-gray-50/50 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className={`mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg ${
                      act.type === 'demande' ? 'bg-blue-50 border border-blue-100 text-blue-500' : 'bg-amber-50 border border-amber-100 text-amber-500'
                    }`}>
                      {act.type === 'demande' ? <ClipboardList size={13} /> : <RotateCcw size={13} />}
                    </div>
                    <div className="min-w-0 flex-1 text-left">
                      <div className="flex items-start justify-between gap-3">
                        <p className="truncate text-[12px] font-bold text-gray-800">{act.title}</p>
                        <span className="flex-shrink-0 text-[10px] font-semibold text-gray-400">
                          {act.timestamp ? new Date(act.timestamp).toLocaleDateString('fr-FR') : '—'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] font-semibold text-gray-400 truncate">{act.description}</p>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="px-6 py-8 text-center text-[12px] text-gray-400">Aucune activité récente</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
