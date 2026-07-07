import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ShoppingBag,
  ClipboardList,
  Gift,
  AlertTriangle,
  Plus,
  Activity,
  CheckCircle,
  ArrowRight,
  Eye,
  Upload,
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

import { getMarches } from '../../api/procurement';
import { useAuthStore } from '../../store/authStore';

const PIE_COLORS = ['#7C3AED', '#6366F1', '#14B8A6'];

function pick(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

function getRemainingDays(dateLivraisonPrevue, dateReception = null, statut = '') {
  if (statut === 'receptionne_et_stocke') return 'Livré';
  if (statut === 'refuse') return 'Refusé';
  if (!dateLivraisonPrevue) return '—';
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const delivery = new Date(dateLivraisonPrevue);
  delivery.setHours(0, 0, 0, 0);
  
  const diffTime = delivery.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
}

function PremiumKpiCard({ label, value, icon: Icon, indicatorColor = '#7C3AED', percent = 70, onClick }) {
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
          <span className="text-[12px] text-gray-500 font-medium">Acquisitions</span>
          <span className="text-[12px] font-bold" style={{ color: p.color }}>{p.value}</span>
        </div>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const prenom = pick(user?.first_name, user?.firstName, user?.nom_complet, user?.nomComplet, 'Financier');

  // Query all Marches
  const marchesQuery = useQuery({
    queryKey: ['procurement', 'marches', 'dashboard'],
    queryFn: () => getMarches(),
    staleTime: 30000,
  });

  const rawMarches = marchesQuery.data?.data?.results ?? marchesQuery.data?.data ?? [];

  // Calculate Metrics
  const marchesList = rawMarches.filter(m => (m.type_acquisition ?? m.typeAcquisition) === 'marche');
  const bcList = rawMarches.filter(m => (m.type_acquisition ?? m.typeAcquisition) === 'bon_commande');
  const donsList = rawMarches.filter(m => (m.type_acquisition ?? m.typeAcquisition) === 'donation');
  
  const alertesCount = rawMarches.filter(m => {
    const days = getRemainingDays(m.date_livraison_prevue ?? m.dateLivraisonPrevue, null, m.statut);
    return typeof days === 'number' && days < 0;
  }).length;

  const totalCount = rawMarches.length || 1;
  const pctMarches = Math.round((marchesList.length / totalCount) * 100);
  const pctBc = Math.round((bcList.length / totalCount) * 100);
  const pctDons = Math.round((donsList.length / totalCount) * 100);
  const pctAlertes = Math.round((alertesCount / totalCount) * 100);

  // Chart Data: Monthly Acquisitions
  const chartData = useMemo(() => {
    const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
    const counts = Array(12).fill(0);

    rawMarches.forEach((m) => {
      const dateStr = m.date_creation ?? m.dateCreation;
      if (dateStr) {
        const month = new Date(dateStr).getMonth();
        counts[month]++;
      }
    });

    return months.map((m, idx) => ({
      mois: m,
      count: counts[idx],
    }));
  }, [rawMarches]);

  // Distribution donut chart data
  const distributionData = useMemo(() => {
    return [
      { name: 'Marchés', value: marchesList.length },
      { name: 'Bons Commande', value: bcList.length },
      { name: 'Dons', value: donsList.length },
    ].filter(item => item.value > 0);
  }, [marchesList, bcList, donsList]);

  // Activity feed
  const recentActivities = useMemo(() => {
    return rawMarches
      .map((m) => ({
        id: m.id_marche ?? m.idMarche,
        title: m.titre ?? m.reference ?? 'Acquisition',
        description: `Type: ${m.type_acquisition ?? m.typeAcquisition} · Statut: ${m.statut}`,
        timestamp: m.date_creation ?? m.dateCreation,
      }))
      .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))
      .slice(0, 5);
  }, [rawMarches]);

  const kpis = [
    { label: 'Marchés en cours', value: marchesList.length, icon: ShoppingBag, color: '#7C3AED', percent: pctMarches, link: '/financiere/marches' },
    { label: 'Bons de Commande', value: bcList.length, icon: ClipboardList, color: '#6366F1', percent: pctBc, link: '/financiere/bons-commande' },
    { label: 'Dons enregistrés', value: donsList.length, icon: Gift, color: '#14B8A6', percent: pctDons, link: '/financiere/dons' },
    { label: 'Alertes livraison', value: alertesCount, icon: AlertTriangle, color: '#EF4444', percent: pctAlertes, link: '/financiere/alertes' },
  ];

  return (
    <div className="grid gap-6 rounded-[28px] bg-transparent">
      {/* Top Action shortcuts */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white border border-gray-100 rounded-[20px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
        <div>
          <h2 className="font-bricolage text-[16px] font-bold text-gray-900">Espace Service Financier</h2>
          <p className="text-[12px] text-gray-400 mt-1">Pilotez les acquisitions institutionnelles, importez les fichiers Excel et suivez les livraisons.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => navigate('/financiere/import')}
            className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2 text-[12px] font-bold text-gray-700 shadow-sm transition-all hover:bg-gray-50"
          >
            <Upload size={15} />
            Importer Excel
          </button>
          <button
            onClick={() => navigate('/financiere/marches/nouveau')}
            className="flex items-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-[12px] font-bold text-white shadow-sm transition-all hover:bg-purple-700"
          >
            <Plus size={15} />
            Nouveau Marché
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {marchesQuery.isLoading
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
        {/* Acquisitions bar chart */}
        <div className="rounded-[20px] border border-gray-100 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
          <div className="mb-4">
            <h3 className="font-bricolage text-[15px] font-bold text-gray-900">Flux des Acquisitions</h3>
            <p className="text-[11px] text-gray-400 mt-0.5">Suivi mensuel de la création des dossiers d'acquisition</p>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -24, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="rgba(0,0,0,0.03)" />
              <XAxis dataKey="mois" tick={{ fontSize: 10, fill: '#9CA3AF', fontWeight: 600 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#9CA3AF', fontWeight: 600 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(124, 58, 237, 0.02)' }} />
              <Bar dataKey="count" fill="#7C3AED" radius={[4, 4, 0, 0]} barSize={14} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Distribution Donut */}
        <div className="rounded-[20px] border border-gray-100 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)] flex flex-col justify-between">
          <h3 className="font-bricolage text-[14px] font-bold text-gray-900">Répartition des Dossiers</h3>
          {distributionData.length > 0 ? (
            <>
              <div className="relative h-[140px] flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={distributionData}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={60}
                      dataKey="value"
                      paddingAngle={3}
                    >
                      {distributionData.map((entry, index) => (
                        <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} style={{ outline: 'none' }} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute text-center flex flex-col justify-center items-center pointer-events-none">
                  <span className="font-bricolage text-[20px] font-extrabold text-gray-900 leading-none">
                    {distributionData.reduce((acc, curr) => acc + curr.value, 0)}
                  </span>
                  <span className="text-[9px] text-gray-400 uppercase font-bold tracking-wider mt-1">Total</span>
                </div>
              </div>
              <div className="flex flex-col gap-2 mt-4">
                {distributionData.map((entry, index) => (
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
              Aucun dossier enregistré
            </div>
          )}
        </div>
      </div>

      {/* Bottom Section */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Recent Marchés */}
        <div className="overflow-hidden rounded-[20px] border border-gray-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.015)] xl:col-span-2">
          <div className="flex items-center justify-between border-b border-gray-50 px-6 py-4">
            <h3 className="font-bricolage text-[14px] font-bold text-gray-900">Dossiers récents</h3>
            <button
              onClick={() => navigate('/financiere/marches')}
              className="flex items-center gap-1 text-[11px] font-bold text-purple-600 hover:text-purple-700 transition-colors"
            >
              Voir tout <ArrowRight size={12} />
            </button>
          </div>
          {marchesQuery.isLoading ? (
            <div className="p-6 h-48 bg-gray-50 animate-pulse rounded-b-xl" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/75 border-b border-gray-100">
                    {['Référence / Titre', 'Type', 'Statut', 'Date création', 'Action'].map((h) => (
                      <th key={h} className="px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-gray-400">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {rawMarches.slice(0, 4).length > 0 ? (
                    rawMarches.slice(0, 4).map((m) => {
                      const id = m.id_marche ?? m.idMarche;
                      const basePath = (m.type_acquisition ?? m.typeAcquisition) === 'bon_commande' ? 'bons-commande' : (m.type_acquisition ?? m.typeAcquisition) === 'donation' ? 'dons' : 'marches';
                      return (
                        <tr key={id} onClick={() => navigate(`/financiere/${basePath}/${id}`)} className="cursor-pointer hover:bg-gray-50/50 transition-colors">
                          <td className="px-6 py-4 font-semibold text-slate-800 text-[13px]">{m.titre || m.reference || '—'}</td>
                          <td className="px-6 py-4 text-[12px] font-medium text-slate-600 capitalize">
                            {(m.type_acquisition ?? m.typeAcquisition ?? '').replaceAll('_', ' ')}
                          </td>
                          <td className="px-6 py-4 text-[12px] font-medium text-slate-600 capitalize">
                            {(m.statut ?? '').replaceAll('_', ' ')}
                          </td>
                          <td className="px-6 py-4 text-[12px] font-semibold text-gray-400">
                            {new Date(m.date_creation ?? m.dateCreation).toLocaleDateString('fr-FR')}
                          </td>
                          <td className="px-6 py-4">
                            <button style={{ border: 'none', background: 'none', cursor: 'pointer' }} className="text-gray-400 hover:text-purple-500">
                              <Eye size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-[12px] text-gray-400">Aucun dossier enregistré</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Activity Timeline */}
        <div className="overflow-hidden rounded-[20px] border border-gray-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
          <div className="flex items-center justify-between border-b border-gray-50 px-6 py-4">
            <h3 className="font-bricolage text-[14px] font-bold text-gray-900">Flux d'Activité</h3>
            <Activity size={15} className="text-gray-400" />
          </div>
          <div className="divide-y divide-gray-50">
            {recentActivities.length > 0 ? (
              recentActivities.map((act) => (
                <div key={act.id} className="px-6 py-3.5 hover:bg-gray-50/50 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-purple-50 border border-purple-100 text-purple-500">
                      <ShoppingBag size={13} />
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
              <div className="px-6 py-8 text-center text-[12px] text-gray-400">Aucune activité enregistrée</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
