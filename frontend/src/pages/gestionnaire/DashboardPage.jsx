import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Activity,
  ArrowRight,
  BarChart2,
  CheckCircle,
  ClipboardList,
  FileCheck,
  FileSignature,
  Package,
  TrendingDown,
  TrendingUp,
  ShoppingBag,
  Gift,
  Timer,
  FileText,
  Eye,
  Plus,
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

import { getDashboard } from '../../api/reporting';
import { useAuthStore } from '../../store/authStore';

const STALE_TIME = 30_000;
const PIE_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EF4444'];

const URGENCE_BADGES = {
  normal: { label: 'Normal', bg: 'bg-gray-50', text: 'text-gray-600 border border-gray-100' },
  moyen: { label: 'Moyen', bg: 'bg-amber-50', text: 'text-amber-600 border border-amber-100' },
  urgent: { label: 'Urgent', bg: 'bg-red-50', text: 'text-red-600 border border-red-100' },
};

const DEMANDE_STATUT_BADGES = {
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

function SkeletonCard() {
  return (
    <div className="relative overflow-hidden rounded-[20px] border border-gray-100 bg-white p-6 shadow-sm">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-4 w-28 rounded-full bg-gray-100 animate-pulse" />
          <div className="h-8 w-8 rounded-lg bg-gray-100 animate-pulse" />
        </div>
        <div className="h-8 w-24 rounded-lg bg-gray-100 animate-pulse" />
        <div className="h-1.5 w-full rounded-full bg-gray-100 animate-pulse" />
      </div>
    </div>
  );
}

function PremiumKpiCard({ label, value, icon: Icon, delta, indicatorColor = '#3B82F6', percent = 70, onClick }) {
  const isPositive = delta !== null && delta !== undefined && Number(delta) >= 0;
  const DeltaIcon = isPositive ? TrendingUp : TrendingDown;
  
  return (
    <div
      onClick={onClick}
      className="group relative cursor-pointer overflow-hidden rounded-[20px] border border-gray-100 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_30px_rgba(0,0,0,0.04)]"
    >
      {/* Subtle top indicator bar */}
      <div 
        className="absolute top-0 left-0 right-0 h-[3px] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ backgroundColor: indicatorColor }}
      />

      <div className="flex items-center justify-between">
        <span className="text-[12px] font-bold text-gray-400 uppercase tracking-wider">{label}</span>
        {Icon && (
          <div 
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-50 text-gray-400 transition-all duration-300 group-hover:scale-105"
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

      {/* Progress indicator bar mimicking the KUB74 design */}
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
      {payload.map((p) => {
        const name = p.name === 'entrees' ? 'Entrées' : p.name === 'sorties' ? 'Sorties' : p.name;
        return (
          <div key={p.name || p.dataKey} className="flex items-center justify-between gap-4 py-0.5">
            <span className="text-[12px] text-gray-500 font-medium">{name}</span>
            <span className="text-[12px] font-bold" style={{ color: p.color || '#0f172a' }}>{p.value}</span>
          </div>
        );
      })}
    </div>
  );
}

function Badge({ map, value }) {
  const entry = map[value];
  if (!entry) {
    return (
      <span className="inline-flex rounded-full bg-gray-50 px-2.5 py-1 text-[11px] font-semibold text-gray-400">
        {value ?? '—'}
      </span>
    );
  }

  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${entry.bg} ${entry.text}`}>
      {entry.label}
    </span>
  );
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getActivityTone(type) {
  if (type === 'decharge_signee') {
    return { bg: 'bg-green-50 border border-green-100', icon: 'text-green-500', iconName: CheckCircle };
  }
  if (type === 'demande_recue') {
    return { bg: 'bg-blue-50 border border-blue-100', icon: 'text-blue-500', iconName: ClipboardList };
  }
  if (type === 'stock_alerte') {
    return { bg: 'bg-red-50 border border-red-100', icon: 'text-red-500', iconName: AlertTriangle };
  }
  return { bg: 'bg-indigo-50 border border-indigo-100', icon: 'text-indigo-500', iconName: FileCheck };
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const prenom = pick(user?.first_name, user?.firstName, user?.nom_complet, user?.nomComplet, user?.username, 'Gestionnaire');

  const [chartPeriod, setChartPeriod] = useState('mois');

  const dashboardQuery = useQuery({
    queryKey: ['reporting', 'dashboard'],
    queryFn: getDashboard,
    staleTime: STALE_TIME,
  });

  const dashboard = dashboardQuery.data?.data ?? dashboardQuery.data ?? {};
  const kpis = dashboard.kpis || dashboard;

  const totalArticles = pick(kpis?.total_articles, kpis?.totalArticles, dashboard.total_articles, dashboard.totalArticles, 0);
  const demandesEnCours = pick(kpis?.demandes_en_cours, kpis?.demandesEnCours, dashboard.demandes_en_cours, dashboard.demandesEnCours, 0);
  const dechargesEnAttente = pick(
    kpis?.decharges_en_attente,
    kpis?.dechargesEnAttente,
    kpis?.decharges_en_attente_signature,
    kpis?.dechargesEnAttenteSignature,
    dashboard.decharges_en_attente,
    dashboard.dechargesEnAttente,
    dashboard.decharges_en_attente_signature,
    dashboard.dechargesEnAttenteSignature,
    0,
  );
  const stockAlerts = pick(kpis?.stock_alerts, kpis?.stockAlerts, kpis?.stock_alerts_count, kpis?.stockAlertsCount, dashboard.stock_alerts, dashboard.stockAlerts, dashboard.stock_alerts_count, dashboard.stockAlertsCount, 0);
  const marchesEnAttente = pick(kpis?.marches_en_attente, kpis?.marchesEnAttente, dashboard.marches_en_attente, dashboard.marchesEnAttente, 0);
  const bcEnAttente = pick(kpis?.bc_en_attente, kpis?.bcEnAttente, dashboard.bc_en_attente, dashboard.bcEnAttente, 0);
  const donsEnAttente = pick(kpis?.dons_en_attente, kpis?.donsEnAttente, dashboard.dons_en_attente, dashboard.donsEnAttente, 0);
  const marchesDelaiProche = pick(kpis?.marches_delai_proche, kpis?.marchesDelaiProche, dashboard.marches_delai_proche, dashboard.marchesDelaiProche, 0);

  // Real totals from backend for dynamic percentages
  const totalResources = pick(kpis?.total_resources, kpis?.totalResources, 0);
  const totalDemandes = pick(kpis?.total_demandes, kpis?.totalDemandes, 0);
  const totalDecharges = pick(kpis?.total_decharges, kpis?.totalDecharges, 0);
  const totalMarches = pick(kpis?.total_marches, kpis?.totalMarches, 0);
  const totalBc = pick(kpis?.total_bc, kpis?.totalBc, 0);
  const totalDons = pick(kpis?.total_dons, kpis?.totalDons, 0);

  // Dynamic percentage calculations
  const pctArticles = totalResources > 0 ? Math.min(100, Math.max(0, Math.round(((totalResources - stockAlerts) / totalResources) * 100))) : 100;
  const pctDemandes = totalDemandes > 0 ? Math.min(100, Math.max(0, Math.round((demandesEnCours / totalDemandes) * 100))) : 0;
  const pctDecharges = totalDecharges > 0 ? Math.min(100, Math.max(0, Math.round((dechargesEnAttente / totalDecharges) * 100))) : 0;
  const pctAlerts = totalResources > 0 ? Math.min(100, Math.max(0, Math.round((stockAlerts / totalResources) * 100))) : 0;
  const pctMarches = totalMarches > 0 ? Math.min(100, Math.max(0, Math.round((marchesEnAttente / totalMarches) * 100))) : 0;
  const pctBc = totalBc > 0 ? Math.min(100, Math.max(0, Math.round((bcEnAttente / totalBc) * 100))) : 0;
  const pctDons = totalDons > 0 ? Math.min(100, Math.max(0, Math.round((donsEnAttente / totalDons) * 100))) : 0;
  const pctDelaiMarches = totalMarches > 0 ? Math.min(100, Math.max(0, Math.round((marchesDelaiProche / totalMarches) * 100))) : 0;

  const acquisitionsData = useMemo(
    () => (dashboard.monthly_acquisitions ?? dashboard.monthlyAcquisitions ?? []).map((item) => ({
      mois: item.mois,
      entrees: Number(pick(item.entrees, item.entreesCount, 0)),
      sorties: Number(pick(item.sorties, item.sortiesCount, 0)),
    })),
    [dashboard.monthly_acquisitions, dashboard.monthlyAcquisitions],
  );

  const categoryData = useMemo(
    () => (dashboard.category_distribution ?? dashboard.categoryDistribution ?? []).map((item) => ({
      name: item.name,
      value: Number(item.value || 0),
    })),
    [dashboard.category_distribution, dashboard.categoryDistribution],
  );

  const recentDemandes = useMemo(
    () => [...(dashboard.recent_demandes ?? dashboard.recentDemandes ?? [])].sort(
      (a, b) => new Date(pick(b.date_demande, b.dateDemande, 0)) - new Date(pick(a.date_demande, a.dateDemande, 0)),
    ),
    [dashboard.recent_demandes, dashboard.recentDemandes],
  );

  const activeAlerts = useMemo(
    () => [...(dashboard.active_alerts ?? dashboard.activeAlerts ?? [])].sort((a, b) => Number(pick(a.jours, a.joursRestants, a.jours_restants, 9999)) - Number(pick(b.jours, b.joursRestants, b.jours_restants, 9999))),
    [dashboard.active_alerts, dashboard.activeAlerts],
  );

  const recentActivity = useMemo(
    () => dashboard.recent_activity ?? dashboard.recentActivity ?? [],
    [dashboard.recent_activity, dashboard.recentActivity],
  );

  const top5Consommables = useMemo(
    () => dashboard.top_5_consommables ?? dashboard.top5Consommables ?? [],
    [dashboard.top_5_consommables, dashboard.top5Consommables],
  );

  // Define KPI Cards details with percentage and accent colors mimicking KUB74
  const kpiCards = [
    {
      label: 'Articles en stock',
      value: totalArticles,
      delta: pick(kpis?.delta_articles, kpis?.deltaArticles, dashboard.delta_articles, dashboard.deltaArticles),
      icon: Package,
      link: '/gestionnaire/stock',
      indicatorColor: '#10B981', // green
      percent: pctArticles,
    },
    {
      label: 'Demandes en cours',
      value: demandesEnCours,
      delta: pick(kpis?.delta_demandes, kpis?.deltaDemandes, dashboard.delta_demandes, dashboard.deltaDemandes),
      icon: ClipboardList,
      link: '/gestionnaire/demandes',
      indicatorColor: '#3B82F6', // primary blue
      percent: pctDemandes,
    },
    {
      label: 'Décharges en attente',
      value: dechargesEnAttente,
      icon: FileText,
      link: '/gestionnaire/decharges',
      indicatorColor: '#8B5CF6', // purple
      percent: pctDecharges,
    },
    {
      label: 'Alertes stock',
      value: stockAlerts,
      icon: AlertTriangle,
      link: '/gestionnaire/stock?filter=alerte',
      indicatorColor: '#EF4444', // red
      percent: pctAlerts,
    },
    {
      label: 'Marchés en attente',
      value: marchesEnAttente,
      icon: FileSignature,
      link: '/gestionnaire/marches',
      indicatorColor: '#F59E0B', // amber
      percent: pctMarches,
    },
    {
      label: 'Bons Commande',
      value: bcEnAttente,
      icon: ShoppingBag,
      link: '/gestionnaire/bons-commande',
      indicatorColor: '#6366F1', // indigo
      percent: pctBc,
    },
    {
      label: 'Dons en attente',
      value: donsEnAttente,
      icon: Gift,
      link: '/gestionnaire/dons',
      indicatorColor: '#14B8A6', // teal
      percent: pctDons,
    },
    {
      label: 'Marchés délai proche',
      value: marchesDelaiProche,
      icon: Timer,
      link: '/gestionnaire/marches',
      indicatorColor: '#F97316', // orange
      percent: pctDelaiMarches,
    },
  ];

  const hasAcquisitionsData = acquisitionsData.some(
    (item) => item.entrees > 0 || item.sorties > 0,
  );
  const hasCategoryData = categoryData.some((item) => item.value > 0);

  // Sum of entrees for stats display like KUB74
  const totalEntreesSum = useMemo(() => {
    return acquisitionsData.reduce((acc, curr) => acc + curr.entrees, 0);
  }, [acquisitionsData]);

  return (
    <div className="grid gap-6 rounded-[28px] bg-transparent">
      {/* Top action/shortcut widget panel */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white border border-gray-100 rounded-[20px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
        <div>
          <h2 className="font-bricolage text-[16px] font-bold text-gray-900">Bienvenue dans votre tableau de bord</h2>
          <p className="text-[12px] text-gray-400 mt-1">Gérez le matériel institutionnel, suivez les acquisitions et pilotez les demandes.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => navigate('/gestionnaire/import')}
            className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2 text-[12px] font-bold text-gray-700 shadow-sm transition-all hover:bg-gray-50"
          >
            <Plus size={15} />
            Importer Excel
          </button>
          <button
            onClick={() => navigate('/gestionnaire/demandes')}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-[12px] font-bold text-white shadow-sm transition-all hover:bg-blue-700"
          >
            <ClipboardList size={15} />
            Voir les Demandes
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {dashboardQuery.isLoading
          ? Array.from({ length: 8 }).map((_, index) => <SkeletonCard key={`kpi-skeleton-${index}`} />)
          : kpiCards.map((kpi) => (
              <PremiumKpiCard
                key={kpi.label}
                label={kpi.label}
                value={kpi.value}
                icon={kpi.icon}
                delta={kpi.delta}
                indicatorColor={kpi.indicatorColor}
                percent={kpi.percent}
                onClick={() => navigate(kpi.link)}
              />
            ))}
      </div>

      {/* Main Charts & Side Panels */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(320px,0.9fr)]">
        
        {/* Acquisitions Bar Chart Card */}
        <div className="rounded-[20px] border border-gray-100 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)] transition-all duration-300">
          <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-blue-500" />
                <h3 className="font-bricolage text-[15px] font-bold text-gray-900">
                  Acquisitions & Flux de Stock
                </h3>
              </div>
              <p className="mt-1 text-[11px] text-gray-400">Suivi mensuel des entrées et sorties de matériel</p>
            </div>
            
            <div className="flex items-center gap-4">
              {/* Day/Month Switcher mimicking KUB74 */}
              <div className="inline-flex rounded-lg bg-gray-50 p-1 border border-gray-100">
                <button
                  onClick={() => setChartPeriod('semaine')}
                  className={`rounded-md px-3 py-1 text-[11px] font-bold transition-all ${
                    chartPeriod === 'semaine' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400 hover:text-gray-900'
                  }`}
                >
                  Semaine
                </button>
                <button
                  onClick={() => setChartPeriod('mois')}
                  className={`rounded-md px-3 py-1 text-[11px] font-bold transition-all ${
                    chartPeriod === 'mois' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400 hover:text-gray-900'
                  }`}
                >
                  Mois
                </button>
              </div>
            </div>
          </div>

          {/* Left stats summary like KUB74 bank status */}
          <div className="mb-6 flex items-center justify-between rounded-xl bg-gray-50 p-4 border border-gray-100">
            <div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Cumul Entrées (12 mois)</span>
              <p className="font-bricolage text-[20px] font-extrabold text-blue-600">{totalEntreesSum} articles</p>
            </div>
            <div className="flex gap-4">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-md bg-blue-500" />
                <span className="text-[11px] font-semibold text-gray-600">Entrées</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-md bg-blue-200" />
                <span className="text-[11px] font-semibold text-gray-600">Sorties</span>
              </div>
            </div>
          </div>

          {hasAcquisitionsData ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={acquisitionsData} margin={{ top: 10, right: 10, left: -24, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgba(0,0,0,0.03)" />
                <XAxis
                  dataKey="mois"
                  tick={{ fontSize: 10, fill: '#9CA3AF', fontFamily: 'Inter', fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: '#9CA3AF', fontFamily: 'JetBrains Mono', fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(59, 130, 246, 0.02)' }} />
                <Bar dataKey="entrees" fill="#3B82F6" radius={[4, 4, 0, 0]} barSize={12} name="entrees" />
                <Bar dataKey="sorties" fill="#BFDBFE" radius={[4, 4, 0, 0]} barSize={12} name="sorties" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-[240px] flex-col items-center justify-center gap-2 rounded-[20px] bg-gray-50 border border-dashed border-gray-200">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm">
                <BarChart2 size={18} className="text-gray-300" />
              </div>
              <p className="text-[12px] text-gray-400">Aucune acquisition enregistrée</p>
            </div>
          )}
        </div>

        {/* Side Panel 1: Stock Donut Chart */}
        <div className="flex flex-col gap-4">
          <div className="rounded-[20px] border border-gray-100 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)] transition-all duration-300">
            <h3 className="mb-4 font-bricolage text-[14px] font-bold text-gray-900">Répartition du Stock</h3>

            {hasCategoryData ? (
              <>
                <div className="relative h-[160px] flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={70}
                        dataKey="value"
                        paddingAngle={3}
                        startAngle={90}
                        endAngle={-270}
                      >
                        {categoryData.map((entry, index) => (
                          <Cell key={entry.name || index} fill={PIE_COLORS[index % PIE_COLORS.length]} style={{ outline: 'none' }} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>

                  {/* Centered text count */}
                  <div className="absolute text-center flex flex-col justify-center items-center pointer-events-none">
                    <span className="font-bricolage text-[22px] font-extrabold text-gray-900 leading-none">
                      {categoryData.reduce((acc, curr) => acc + curr.value, 0)}
                    </span>
                    <span className="text-[9px] text-gray-400 uppercase font-bold tracking-wider mt-1">
                      Articles
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-2.5">
                  {categoryData.map((entry, index) => (
                    <div key={`${entry.name}-${index}`} className="flex items-center justify-between text-[11px] font-semibold">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-sm"
                          style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }}
                        />
                        <span className="truncate text-gray-500">{entry.name}</span>
                      </div>
                      <span className="font-jetbrains text-gray-900">{entry.value}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex h-[160px] items-center justify-center rounded-[20px] bg-gray-50">
                <p className="text-[12px] text-gray-400">Aucune donnée</p>
              </div>
            )}
          </div>

          {/* Active Alerts Card */}
          <div className="overflow-hidden rounded-[20px] border border-gray-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.015)] transition-all duration-300">
            <div className="flex items-center justify-between border-b border-gray-50 px-6 py-4">
              <h3 className="font-bricolage text-[14px] font-bold text-gray-900">Alertes Actives</h3>
              {activeAlerts.length > 0 && (
                <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-600">
                  {activeAlerts.length}
                </span>
              )}
            </div>

            <div className="divide-y divide-gray-50">
              {activeAlerts.length > 0 ? (
                activeAlerts.slice(0, 4).map((alert) => {
                  const days = Number(pick(alert.jours, alert.joursRestants, alert.jours_restants, 0));
                  const reference = pick(alert.reference, alert.id_marche?.reference, alert.idMarche?.reference, '—');
                  const progress = Number(pick(alert.progress, alert.progression, 0));
                  const isOverdue = days <= 0;

                  return (
                    <div key={pick(alert.id, alert.idAlerte, alert.id_alerte, reference)} className="px-6 py-3.5 hover:bg-gray-50 transition-colors">
                      <div className="flex items-start gap-3">
                        <div
                          className={`mt-1.5 h-2 w-2 flex-shrink-0 rounded-full ring-4 ${
                            isOverdue ? 'bg-red-500 ring-red-100' : days <= 7 ? 'bg-orange-400 ring-orange-100' : 'bg-amber-400 ring-amber-100'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <p className="truncate text-[12px] font-bold text-gray-900">{reference}</p>
                            <span className="flex-shrink-0 text-[10px] font-bold text-gray-400">
                              {isOverdue ? `-${Math.abs(days)}j` : `${days}j`}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[10px] font-semibold text-gray-400">{isOverdue ? 'Délai dépassé' : 'Échéance proche'}</p>
                          <div className="mt-2.5 h-1.5 rounded-full bg-gray-100">
                            <div
                              className={`h-full rounded-full ${isOverdue ? 'bg-red-500' : days <= 3 ? 'bg-orange-400' : 'bg-blue-500'}`}
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="px-6 py-8 text-center">
                  <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-green-50">
                    <CheckCircle size={16} className="text-green-500" />
                  </div>
                  <p className="text-[12px] text-gray-400">Aucune alerte active</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row - Data Table & Activity Timeline */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        
        {/* Recent Demandes Table mimicking the projects table */}
        <div className="overflow-hidden rounded-[20px] border border-gray-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.015)] xl:col-span-2 transition-all duration-300">
          <div className="flex items-center justify-between border-b border-gray-50 px-6 py-4">
            <h3 className="font-bricolage text-[14px] font-bold text-gray-900">Dernières Demandes de Matériel</h3>
            <button
              type="button"
              onClick={() => navigate('/gestionnaire/demandes')}
              className="flex items-center gap-1 text-[11px] font-bold text-blue-600 transition-colors hover:text-blue-700"
            >
              Voir tout <ArrowRight size={12} />
            </button>
          </div>

          {dashboardQuery.isLoading ? (
            <div className="p-6">
              <div className="h-[140px] rounded-xl bg-gray-50 animate-pulse" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/75 border-b border-gray-100">
                    {['Référence', 'Service Demandeur', 'Urgence', 'Statut', 'Date', 'Action'].map((header) => (
                      <th key={header} className="px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {recentDemandes.length > 0 ? (
                    recentDemandes.map((demande) => {
                      const demandeId = pick(demande.id, demande.id_demande, demande.idDemande);
                      const serviceName = pick(demande.service?.nom_service, demande.service?.nomService, '—');
                      const reference = pick(demande.reference, `#${demandeId}`);

                      return (
                        <tr
                          key={demandeId}
                          onClick={() => navigate(`/gestionnaire/demandes/${demandeId}`)}
                          className="group cursor-pointer hover:bg-gray-50/50 transition-colors"
                        >
                          <td className="px-6 py-4 font-jetbrains text-[12px] font-bold text-gray-500">{reference}</td>
                          <td className="px-6 py-4 text-[13px] font-semibold text-gray-800">{serviceName}</td>
                          <td className="px-6 py-4">
                            <Badge map={URGENCE_BADGES} value={demande.urgence} />
                          </td>
                          <td className="px-6 py-4">
                            <Badge map={DEMANDE_STATUT_BADGES} value={demande.statut} />
                          </td>
                          <td className="px-6 py-4 text-[12px] font-semibold text-gray-400">{formatDate(pick(demande.date_demande, demande.dateDemande))}</td>
                          <td className="px-6 py-4">
                            <button
                              type="button"
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-gray-100 bg-white text-gray-400 shadow-sm transition-all hover:bg-gray-50 hover:text-blue-500"
                            >
                              <Eye size={12} />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-[12px] text-gray-400">
                        Aucune demande récente
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Activity Timeline Card */}
        <div className="overflow-hidden rounded-[20px] border border-gray-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.015)] transition-all duration-300">
          <div className="flex items-center justify-between border-b border-gray-50 px-6 py-4">
            <h3 className="font-bricolage text-[14px] font-bold text-gray-900">Activité Récente</h3>
            <Activity size={15} className="text-gray-400" />
          </div>

          <div className="divide-y divide-gray-50">
            {recentActivity.length > 0 ? (
              recentActivity.map((item) => {
                const tone = getActivityTone(item.type);
                const ActivityIcon = tone.iconName;

                return (
                  <div key={item.id} className="px-6 py-3.5 hover:bg-gray-50/50 transition-colors">
                    <div className="flex items-start gap-3.5">
                      <div className={`mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg ${tone.bg}`}>
                        <ActivityIcon size={13} className={tone.icon} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <p className="truncate text-[12px] font-bold text-gray-800">{item.title}</p>
                          <span className="flex-shrink-0 text-[10px] font-semibold text-gray-400">{formatDateTime(item.timestamp)}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] font-semibold text-gray-400">{item.description}</p>
                        <p className="mt-1 text-[9px] font-bold text-gray-400/75 uppercase tracking-wider">{item.time_ago}</p>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="px-6 py-10 text-center">
                <p className="text-[12px] text-gray-400">Aucune activité récente</p>
              </div>
            )}
          </div>
        </div>
        
        {/* Top 5 Consommables (low stock alert list) */}
        <div className="overflow-hidden rounded-[20px] border border-gray-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.015)] xl:col-span-3 transition-all duration-300">
          <div className="flex items-center justify-between border-b border-gray-50 px-6 py-4">
            <h3 className="font-bricolage text-[14px] font-bold text-gray-900">Consommables en Stock Critique</h3>
            <Package size={15} className="text-gray-400" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-gray-100">
            {top5Consommables.length > 0 ? (
              top5Consommables.slice(0, 3).map((item) => (
                <div key={item.id} className="p-6 hover:bg-gray-50/50 transition-colors">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-gray-800">{item.designation}</p>
                      <p className="mt-1 text-[11px] font-semibold text-gray-400">
                        Seuil d'alerte: {item.seuil_alerte ?? '—'}
                      </p>
                      <div className="mt-3.5 h-1.5 w-full rounded-full bg-gray-100">
                        <div
                          className="h-full rounded-full bg-red-500"
                          style={{ width: `${Math.min(100, Math.max(5, (item.quantite_disponible / (item.seuil_alerte || 1)) * 100))}%` }}
                        />
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className={`font-jetbrains text-[15px] font-bold ${item.alerte ? 'text-red-500' : 'text-green-500'}`}>
                        {item.quantite_disponible}
                      </p>
                      <p className="text-[9px] text-gray-400 uppercase font-bold tracking-wider mt-0.5">Disponibles</p>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-3 p-10 text-center">
                <p className="text-[12px] text-gray-400">Aucun consommable en alerte</p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
