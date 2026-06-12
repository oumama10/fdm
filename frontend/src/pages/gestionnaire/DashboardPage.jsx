import React, { useMemo } from 'react';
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
  LogOut,
  Package,
  TrendingDown,
  TrendingUp,
  ShoppingBag,
  Clock,
  Gift,
  Timer,
  FileText,
} from 'lucide-react';
import NotificationBell from '../../components/layout/NotificationBell';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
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
const CHART_COLORS = ['#1D9E75', '#9FE1CB', '#5DCAA5', '#0F6E56'];
const PIE_COLORS = ['#0C447C', '#16a34a', '#f59e0b', '#7c3aed', '#ef4444'];

const URGENCE_BADGES = {
  normal: { label: 'Normal', bg: 'bg-surface', text: 'text-black/60' },
  moyen: { label: 'Moyen', bg: 'bg-gold-100', text: 'text-gold-600' },
  urgent: { label: 'Urgent', bg: 'bg-red-50', text: 'text-red-600' },
};

const DEMANDE_STATUT_BADGES = {
  en_cours:    { label: 'En cours',    bg: 'bg-blue-50',   text: 'text-blue-700'   },
  traite:      { label: 'Traité',      bg: 'bg-green-50',  text: 'text-green-700'  },
  en_instance: { label: 'En instance', bg: 'bg-orange-50', text: 'text-orange-600' },
  refuse:      { label: 'Refusé',      bg: 'bg-red-50',    text: 'text-red-600'    },
};

function pick(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

function SkeletonCard() {
  return (
    <div className="relative overflow-hidden rounded-[24px] border border-white/60 bg-white/85 p-5 shadow-[0_12px_32px_rgba(15,23,42,0.05)] backdrop-blur-sm">
      <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-black/5 to-transparent" />
      <div className="space-y-3">
        <div className="h-3 w-28 rounded-full bg-black/5" />
        <div className="h-8 w-20 rounded-full bg-black/5" />
        <div className="h-3 w-36 rounded-full bg-black/5" />
      </div>
    </div>
  );
}



function GlowKpiCard({ label, value, icon, gradient, delta, onClick, shadowColor = 'rgba(124, 58, 237, 0.4)' }) {
  const isPositive = delta !== null && delta !== undefined && Number(delta) >= 0;
  const DeltaIcon = isPositive ? TrendingUp : TrendingDown;
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        borderRadius: 24,
        padding: '20px 22px',
        background: gradient,
        color: '#fff',
        position: 'relative',
        overflow: 'hidden',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        cursor: 'pointer',
        border: 'none',
        textAlign: 'left',
        width: '100%',
        boxShadow: `0 10px 25px -5px ${shadowColor}`,
      }}
      className="group"
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-4px)';
        e.currentTarget.style.boxShadow = `0 20px 30px -10px ${shadowColor}`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = `0 10px 25px -5px ${shadowColor}`;
      }}
    >
      <div style={{ position: 'absolute', top: -12, right: -12, width: 80, height: 80, borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
      <div className="relative z-1 flex flex-col justify-between h-full min-h-[100px]">
        {/* Top: Icon + Delta */}
        <div className="flex items-start justify-between w-full">
          <div style={{
            width: 42, height: 42, borderRadius: 12,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'rgba(255,255,255,0.18)',
            backdropFilter: 'blur(8px)',
          }}>
            {icon && React.createElement(icon, { size: 22, strokeWidth: 1.8, color: '#fff' })}
          </div>
          {delta !== null && delta !== undefined && (
            <div className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: 'rgba(255,255,255,0.2)' }}>
              <DeltaIcon size={12} color="#fff" />
              <span className="text-white">{Math.abs(Number(delta))}%</span>
            </div>
          )}
        </div>

        {/* Bottom: Value + Label */}
        <div className="mt-auto">
          <p className="font-['Bricolage_Grotesque'] text-[30px] font-extrabold tracking-[-0.04em] leading-none text-white">
            {value}
          </p>
          <p className="text-[12px] font-medium text-white/70 mt-1.5 uppercase tracking-wider">{label}</p>
        </div>
      </div>
    </button>
  );
}

function PremiumKpiCard({ label, value, icon, accent, soft, delta, onClick, shadowColor = 'rgba(0, 0, 0, 0.05)' }) {
  const isPositive = delta !== null && delta !== undefined && Number(delta) >= 0;
  const DeltaIcon = isPositive ? TrendingUp : TrendingDown;
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        border: '1px solid rgba(255, 255, 255, 0.7)',
        borderRadius: 24,
        padding: '20px 22px',
        background: `linear-gradient(135deg, ${soft} 0%, #ffffff 100%)`,
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        cursor: 'pointer',
        textAlign: 'left',
        width: '100%',
        boxShadow: `0 10px 25px -5px ${shadowColor}`,
      }}
      className="group"
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-4px)';
        e.currentTarget.style.boxShadow = `0 20px 30px -10px ${shadowColor}`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = `0 10px 25px -5px ${shadowColor}`;
      }}
    >
      <div className="flex flex-col justify-between h-full min-h-[100px]">
        {/* Top: Icon + Delta */}
        <div className="flex items-start justify-between w-full">
          <div style={{
            width: 42, height: 42, borderRadius: 12,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: `linear-gradient(135deg, ${accent}15 0%, ${accent}08 100%)`,
          }}>
            {icon && React.createElement(icon, { size: 22, strokeWidth: 1.8, color: accent })}
          </div>
          {delta !== null && delta !== undefined && (
            <div className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${isPositive ? 'text-green-600 bg-green-50' : 'text-red-500 bg-red-50'}`}>
              <DeltaIcon size={12} />
              <span>{Math.abs(Number(delta))}%</span>
            </div>
          )}
        </div>

        {/* Bottom: Value + Label */}
        <div className="mt-auto">
          <p className="font-['Bricolage_Grotesque'] text-[30px] font-extrabold tracking-[-0.04em] leading-none" style={{ color: accent }}>
            {value}
          </p>
          <p className="text-[12px] font-medium text-black/45 mt-1.5 uppercase tracking-wider">{label}</p>
        </div>
      </div>
    </button>
  );
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: 'rgba(255, 255, 255, 0.95)',
      backdropFilter: 'blur(12px)',
      border: '1px solid rgba(0, 0, 0, 0.06)',
      borderRadius: 12,
      padding: '10px 14px',
      boxShadow: '0 8px 32px rgba(15, 23, 42, 0.12)',
      minWidth: 140,
    }}>
      {label && <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6, fontWeight: 600, letterSpacing: '0.02em' }}>{label}</div>}
      {payload.map((p) => {
        const name = p.name === 'entrees' ? 'Entrées' : p.name === 'sorties' ? 'Sorties' : p.name;
        return (
          <div key={p.name || p.dataKey} style={{ fontSize: 12, fontWeight: 700, color: p.color || '#0f172a', marginBottom: 2 }}>
            {name} : {p.value}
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
      <span className="inline-flex rounded-full bg-surface px-2.5 py-1 text-[11px] font-medium text-black/40">
        {value ?? '—'}
      </span>
    );
  }

  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium ${entry.bg} ${entry.text}`}>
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

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bonjour';
  if (hour < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

function getActivityTone(type) {
  if (type === 'decharge_signee') {
    return { bg: 'bg-green-50', icon: 'text-green-500', iconName: CheckCircle };
  }
  if (type === 'demande_recue') {
    return { bg: 'bg-amber-50', icon: 'text-amber-500', iconName: ClipboardList };
  }
  if (type === 'stock_alerte') {
    return { bg: 'bg-red-50', icon: 'text-red-500', iconName: AlertTriangle };
  }
  return { bg: 'bg-brand-100', icon: 'text-brand-700', iconName: FileCheck };
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const prenom = pick(user?.first_name, user?.firstName, user?.nom_complet, user?.nomComplet, user?.username, 'Gestionnaire');

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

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

  const greeting = getGreeting();
  const todayLabel = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const kpiCards = [
    {
      label: 'Articles en stock',
      value: totalArticles,
      delta: pick(kpis?.delta_articles, kpis?.deltaArticles, dashboard.delta_articles, dashboard.deltaArticles),
      icon: Package,
      link: '/gestionnaire/stock',
      accent: '#16a34a',
      soft: '#ecfdf5',
      shadowColor: 'rgba(22, 163, 74, 0.12)',
      isGlow: false,
    },
    {
      label: 'Demandes en cours',
      value: demandesEnCours,
      delta: pick(kpis?.delta_demandes, kpis?.deltaDemandes, dashboard.delta_demandes, dashboard.deltaDemandes),
      icon: ClipboardList,
      link: '/gestionnaire/demandes',
      gradient: 'linear-gradient(135deg, #e85d04 0%, #f97316 50%, #fb923c 100%)',
      shadowColor: 'rgba(249, 115, 22, 0.3)',
      isGlow: true,
    },
    {
      label: 'Décharges en attente',
      value: dechargesEnAttente,
      icon: FileText,
      link: '/gestionnaire/decharges',
      gradient: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 50%, #818cf8 100%)',
      shadowColor: 'rgba(99, 102, 241, 0.3)',
      isGlow: true,
    },
    {
      label: 'Alertes stock',
      value: stockAlerts,
      icon: AlertTriangle,
      link: '/gestionnaire/stock?filter=alerte',
      gradient: 'linear-gradient(135deg, #b91c1c 0%, #ef4444 50%, #f87171 100%)',
      shadowColor: 'rgba(239, 68, 68, 0.3)',
      isGlow: true,
    },
    {
      label: 'Marchés en attente',
      value: marchesEnAttente,
      icon: FileSignature,
      link: '/gestionnaire/marches',
      accent: '#a855f7',
      soft: '#faf5ff',
      shadowColor: 'rgba(168, 85, 247, 0.12)',
      isGlow: false,
    },
    {
      label: 'Bons Commande en attente',
      value: bcEnAttente,
      icon: ShoppingBag,
      link: '/gestionnaire/bons-commande',
      accent: '#6366f1',
      soft: '#eef2ff',
      shadowColor: 'rgba(99, 102, 241, 0.12)',
      isGlow: false,
    },
    {
      label: 'Dons en attente',
      value: donsEnAttente,
      icon: Gift,
      link: '/gestionnaire/dons',
      accent: '#10b981',
      soft: '#ecfdf5',
      shadowColor: 'rgba(16, 185, 129, 0.12)',
      isGlow: false,
    },
    {
      label: 'Délai marchés proche',
      value: marchesDelaiProche,
      icon: Timer,
      link: '/gestionnaire/marches',
      gradient: 'linear-gradient(135deg, #c2410c 0%, #f97316 50%, #fdba74 100%)',
      shadowColor: 'rgba(194, 65, 12, 0.3)',
      isGlow: true,
    },
  ];

  const hasAcquisitionsData = acquisitionsData.some(
    (item) => item.entrees > 0 || item.sorties > 0,
  );
  const hasCategoryData = categoryData.some((item) => item.value > 0);



  return (
    <div className="grid gap-6 rounded-[28px] bg-transparent">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {dashboardQuery.isLoading
          ? Array.from({ length: 8 }).map((_, index) => <SkeletonCard key={`kpi-skeleton-${index}`} />)
          : kpiCards.map((kpi) => {
              const navigateTo = () => navigate(kpi.link);
              return kpi.isGlow ? (
                <GlowKpiCard
                  key={kpi.label}
                  label={kpi.label}
                  value={kpi.value}
                  icon={kpi.icon}
                  gradient={kpi.gradient}
                  delta={kpi.delta}
                  onClick={navigateTo}
                  shadowColor={kpi.shadowColor}
                />
              ) : (
                <PremiumKpiCard
                  key={kpi.label}
                  label={kpi.label}
                  value={kpi.value}
                  icon={kpi.icon}
                  accent={kpi.accent}
                  soft={kpi.soft}
                  delta={kpi.delta}
                  onClick={navigateTo}
                  shadowColor={kpi.shadowColor}
                />
              );
            })}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(320px,0.9fr)]">
        <div className="rounded-[24px] border border-white/70 bg-white/85 p-5 shadow-[0_12px_32px_rgba(15,23,42,0.05)] backdrop-blur-sm xl:col-span-1 transition-all duration-300 hover:-translate-y-[2px] hover:shadow-[0_18px_40px_rgba(15,23,42,0.08)]">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h3 className="font-['Bricolage_Grotesque'] text-[15px] font-semibold tracking-[-0.02em] text-ink">
                Acquisitions des 12 derniers mois
              </h3>
              <p className="mt-0.5 text-[11px] text-black/45">Marchés, bons de commande et dons validés</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {[
                { color: '#1D9E75', label: 'Entrées' },
                { color: '#9FE1CB', label: 'Sorties' },
              ].map(({ color, label }) => (
                <div key={label} className="flex items-center gap-1.5 text-[11px] text-black/50">
                  <span className="inline-block h-2 w-2 rounded-[2px]" style={{ backgroundColor: color }} />
                  {label}
                </div>
              ))}
            </div>
          </div>

          {hasAcquisitionsData ? (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={acquisitionsData} margin={{ top: 4, right: 6, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="entreesGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1D9E75" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#1D9E75" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="sortiesGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#9FE1CB" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#9FE1CB" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="rgba(15,23,42,0.05)" strokeDasharray="0" />
                <XAxis
                  dataKey="mois"
                  tick={{ fontSize: 10, fill: 'rgba(15,23,42,0.35)', fontFamily: 'DM Sans' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: 'rgba(15,23,42,0.35)', fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'rgba(15, 23, 42, 0.05)', strokeWidth: 1 }} />
                <Area type="monotone" dataKey="entrees" stroke="#1D9E75" strokeWidth={2.5} fill="url(#entreesGradient)" dot={false} activeDot={{ r: 5, strokeWidth: 0, fill: '#1D9E75' }} />
                <Area type="monotone" dataKey="sorties" stroke="#9FE1CB" strokeWidth={2.5} fill="url(#sortiesGradient)" dot={false} activeDot={{ r: 5, strokeWidth: 0, fill: '#9FE1CB' }} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-[200px] flex-col items-center justify-center gap-2 rounded-[20px] bg-[linear-gradient(180deg,rgba(255,255,255,0.2),rgba(246,247,251,0.7))]">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-black/5">
                <BarChart2 size={18} className="text-black/20" />
              </div>
              <p className="text-[12px] text-black/35">Aucune acquisition enregistrée</p>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-[24px] border border-white/70 bg-white/85 p-5 shadow-[0_12px_32px_rgba(15,23,42,0.05)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-[2px] hover:shadow-[0_18px_40px_rgba(15,23,42,0.08)]">
            <h3 className="mb-4 font-['Bricolage_Grotesque'] text-[14px] font-semibold tracking-[-0.02em] text-ink">Répartition du stock</h3>

            {hasCategoryData ? (
              <>
                <div style={{ position: 'relative', height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        cx="50%"
                        cy="50%"
                        innerRadius={58}
                        outerRadius={76}
                        dataKey="value"
                        paddingAngle={4}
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

                  {/* Center Text inside the Donut */}
                  <div style={{
                    position: 'absolute',
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    pointerEvents: 'none',
                  }}>
                    <span style={{ fontSize: 20, fontWeight: 800, color: '#111827', fontFamily: "'Bricolage Grotesque', sans-serif", lineHeight: 1 }}>
                      {categoryData.reduce((acc, curr) => acc + curr.value, 0)}
                    </span>
                    <span style={{ fontSize: 9, color: 'rgba(0,0,0,0.4)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em', marginTop: 2 }}>
                      Articles
                    </span>
                  </div>
                </div>

                <div className="mt-2 flex flex-col gap-2">
                  {categoryData.map((entry, index) => (
                    <div key={`${entry.name}-${index}`} className="flex items-center justify-between text-[12px]">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-sm"
                          style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }}
                        />
                        <span className="truncate text-black/60">{entry.name}</span>
                      </div>
                      <span className="font-jetbrains text-black/50">{entry.value}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex h-[160px] items-center justify-center rounded-[20px] bg-[linear-gradient(180deg,rgba(255,255,255,0.2),rgba(246,247,251,0.7))]">
                <p className="text-[12px] text-black/35">Aucune donnée</p>
              </div>
            )}
          </div>

          <div className="overflow-hidden rounded-[24px] border border-white/70 bg-white/85 shadow-[0_12px_32px_rgba(15,23,42,0.05)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-[2px] hover:shadow-[0_18px_40px_rgba(15,23,42,0.08)]">
            <div className="flex items-center justify-between border-b border-black/[0.04] px-5 py-4">
              <h3 className="font-['Bricolage_Grotesque'] text-[14px] font-semibold tracking-[-0.02em] text-ink">Alertes actives</h3>
              {activeAlerts.length > 0 && (
                <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-600">
                  {activeAlerts.length}
                </span>
              )}
            </div>

            <div className="divide-y divide-black/[0.04]">
              {activeAlerts.length > 0 ? (
                activeAlerts.slice(0, 4).map((alert) => {
                  const days = Number(pick(alert.jours, alert.joursRestants, alert.jours_restants, 0));
                  const reference = pick(alert.reference, alert.id_marche?.reference, alert.idMarche?.reference, '—');
                  const progress = Number(pick(alert.progress, alert.progression, 0));
                  const isOverdue = days <= 0;

                  return (
                    <div key={pick(alert.id, alert.idAlerte, alert.id_alerte, reference)} className="px-5 py-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`mt-1.5 h-2.5 w-2.5 flex-shrink-0 rounded-full ring-4 ${
                            isOverdue ? 'bg-red-500 ring-red-50' : days <= 7 ? 'bg-orange-400 ring-orange-50' : 'bg-amber-400 ring-amber-50'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <p className="truncate text-[12px] font-medium text-ink">{reference}</p>
                            <span className="flex-shrink-0 text-[10px] text-black/35">
                              {isOverdue ? `-${Math.abs(days)}j` : `${days}j`}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-black/40">{isOverdue ? 'Délai dépassé' : 'Échéance proche'}</p>
                          <div className="mt-2 h-1.5 rounded-full bg-black/[0.05]">
                            <div
                              className={`h-full rounded-full ${isOverdue ? 'bg-red-500' : days <= 3 ? 'bg-orange-400' : 'bg-brand-500'}`}
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="px-5 py-8 text-center">
                  <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-green-50 shadow-[0_8px_20px_rgba(34,197,94,0.08)]">
                    <CheckCircle size={16} className="text-green-500" />
                  </div>
                  <p className="text-[12px] text-black/35">Aucune alerte active</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="overflow-hidden rounded-[24px] border border-white/70 bg-white/85 shadow-[0_12px_32px_rgba(15,23,42,0.05)] backdrop-blur-sm xl:col-span-2 transition-all duration-300 hover:-translate-y-[2px] hover:shadow-[0_18px_40px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between border-b border-black/[0.04] px-5 py-4">
            <h3 className="font-['Bricolage_Grotesque'] text-[14px] font-semibold tracking-[-0.02em] text-ink">5 dernières demandes</h3>
            <button
              type="button"
              onClick={() => navigate('/gestionnaire/demandes')}
              className="flex items-center gap-1 text-[11px] text-brand-700 transition-colors hover:text-brand-900"
            >
              Voir tout <ArrowRight size={11} />
            </button>
          </div>

          {dashboardQuery.isLoading ? (
            <div className="p-5">
              <div className="h-[140px] rounded-[18px] bg-[linear-gradient(180deg,rgba(255,255,255,0.2),rgba(246,247,251,0.8))]" />
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-[#fafbff]">
                <tr>
                  {['Réf.', 'Service', 'Urgence', 'Statut', 'Date'].map((header) => (
                    <th key={header} className="px-4 py-3 text-left text-[10px] uppercase tracking-[0.14em] text-black/35">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentDemandes.length > 0 ? (
                  recentDemandes.map((demande) => {
                    const demandeId = pick(demande.id, demande.id_demande, demande.idDemande);
                    const serviceName = pick(demande.service?.nom_service, demande.service?.nomService, '—');
                    const reference = pick(demande.reference, `#${demandeId}`);

                    return (
                      <tr
                        key={demandeId}
                        onClick={() => navigate(`/gestionnaire/demandes/${demandeId}`)}
                        className="cursor-pointer border-t border-black/[0.04] transition-colors hover:bg-brand-100/10"
                      >
                        <td className="px-4 py-3 font-jetbrains text-[12px] text-black/60">{reference}</td>
                        <td className="px-4 py-3 text-[13px] text-ink">{serviceName}</td>
                        <td className="px-4 py-3">
                          <Badge map={URGENCE_BADGES} value={demande.urgence} />
                        </td>
                        <td className="px-4 py-3">
                          <Badge map={DEMANDE_STATUT_BADGES} value={demande.statut} />
                        </td>
                        <td className="px-4 py-3 text-[12px] text-black/40">{formatDate(pick(demande.date_demande, demande.dateDemande))}</td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[12px] text-black/35">
                      Aucune demande récente
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>

        <div className="overflow-hidden rounded-[24px] border border-white/70 bg-white/85 shadow-[0_12px_32px_rgba(15,23,42,0.05)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-[2px] hover:shadow-[0_18px_40px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between border-b border-black/[0.04] px-5 py-4">
            <h3 className="font-['Bricolage_Grotesque'] text-[14px] font-semibold tracking-[-0.02em] text-ink">Activité récente</h3>
            <Activity size={15} className="text-black/25" />
          </div>

          <div className="divide-y divide-black/[0.04]">
            {recentActivity.length > 0 ? (
              recentActivity.map((item) => {
                const tone = getActivityTone(item.type);
                const ActivityIcon = tone.iconName;

                return (
                  <div key={item.id} className="px-5 py-3">
                    <div className="flex items-start gap-3">
                      <div className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ${tone.bg} ring-1 ring-black/5`}>
                        <ActivityIcon size={13} className={tone.icon} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <p className="truncate text-[12px] text-ink">{item.title}</p>
                          <span className="flex-shrink-0 text-[10px] text-black/35">{formatDateTime(item.timestamp)}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-black/40">{item.description}</p>
                        <p className="mt-0.5 text-[10px] text-black/30">{item.time_ago}</p>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="px-5 py-8 text-center">
                <p className="text-[12px] text-black/30">Aucune activité récente</p>
              </div>
            )}
          </div>
        </div>
        
        {/* Top 5 Consommables */}
        <div className="overflow-hidden rounded-[24px] border border-white/70 bg-white/85 shadow-[0_12px_32px_rgba(15,23,42,0.05)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-[2px] hover:shadow-[0_18px_40px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between border-b border-black/[0.04] px-5 py-4">
            <h3 className="font-['Bricolage_Grotesque'] text-[14px] font-semibold tracking-[-0.02em] text-ink">Top Consommables (Stock bas)</h3>
            <Package size={15} className="text-black/25" />
          </div>

          <div className="divide-y divide-black/[0.04]">
            {top5Consommables.length > 0 ? (
              top5Consommables.map((item) => (
                <div key={item.id} className="px-5 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium text-ink">{item.designation}</p>
                      <p className="mt-0.5 text-[11px] text-black/40">
                        Seuil: {item.seuil_alerte ?? '—'}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className={`text-[13px] font-jetbrains font-bold ${item.alerte ? 'text-red-600' : 'text-green-600'}`}>
                        {item.quantite_disponible}
                      </p>
                      <p className="text-[10px] text-black/30 uppercase tracking-wider">Restants</p>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="px-5 py-8 text-center">
                <p className="text-[12px] text-black/30">Aucun consommable enregistré</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
