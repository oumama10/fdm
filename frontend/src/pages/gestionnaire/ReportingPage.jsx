import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  RadialBarChart,
  RadialBar,
  Treemap,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart2,
  Box,
  Boxes,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Gift,
  Package,
  ShoppingBag,
  TrendingUp,
  XCircle,
  Zap,
  Timer,
  Target,
  Users,
  Percent,
  Truck,
  Edit,
  RotateCcw,
  Wrench,
  RefreshCw,
} from 'lucide-react';

import {
  getBilanAnnuel,
  getStatistiquesAchats,
  getStatistiquesDemandes,
  getStockInstantane,
  getStockPeriodique,
  getStatistiquesDecharges,
  getStatistiquesRetours,
  getStatistiquesInventaire,
} from '../../api/reporting';
import { getRessources } from '../../api/resources';
import { getLots, getMarches } from '../../api/procurement';

const STALE_TIME = 30_000;

const TABS = [
  { key: 'demandes', label: 'Statistiques Demandes', accent: '#e85d04', soft: '#fff7ed' },
  { key: 'decharges', label: 'Décharges & Signatures', accent: '#6366f1', soft: '#eef2ff' },
  { key: 'retours', label: 'Retours Matériel', accent: '#db2777', soft: '#fdf2f8' },
  { key: 'inventaire', label: 'Inventaire & Instances', accent: '#059669', soft: '#ecfdf5' },
  { key: 'stock',  label: 'État du Stock',        accent: '#0C447C', soft: '#E6F1FB' },
  { key: 'bilan',  label: 'Bilan Annuel',          accent: '#7c3aed', soft: '#f5f3ff' },
  { key: 'achats', label: 'Statistiques Achats',   accent: '#0d9488', soft: '#f0fdfa' },
];

const STOCK_SUBTABS = [
  { key: 'instantane', label: 'Instantané' },
  { key: 'periodique', label: 'Périodique' },
];

const PIE_COLORS = ['#0C447C', '#16a34a', '#f59e0b', '#7c3aed', '#ef4444'];
const DEMANDE_STATUS_COLORS = {
  en_cours: '#f59e0b',
  traite: '#16a34a',
  refuse: '#ef4444',
  en_instance: '#6366f1',
};
const URGENCE_COLORS = {
  normal: '#22c55e',
  moyen: '#f59e0b',
  urgent: '#ef4444',
};
const URGENCE_LABELS = {
  normal: 'Normal',
  moyen: 'Moyen',
  urgent: 'Urgent',
};

const INVENTAIRE_STATUS_COLORS = {
  en_stock: '#3b82f6',
  en_service: '#10b981',
  en_maintenance: '#f59e0b',
  debarras: '#6b7280',
};

const INVENTAIRE_ETAT_COLORS = {
  neuf: '#10b981',
  bon_etat: '#3b82f6',
  endommage: '#f59e0b',
  hors_service: '#ef4444',
  retourne: '#8b5cf6',
};

// ── helpers ───────────────────────────────────────────────────────────────────
function pick(a, b, fallback = 0) { return a ?? b ?? fallback; }
function fmt(v) { return Number(v || 0).toLocaleString('fr-FR'); }
function sumKey(rows, key) { return rows.reduce((s, r) => s + Number(r?.[key] || 0), 0); }
function inDateRange(d, from, to) {
  if (!d) return false;
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return false;
  if (from && date < new Date(`${from}T00:00:00`)) return false;
  if (to   && date > new Date(`${to}T23:59:59`))   return false;
  return true;
}

// ── custom chart tooltip ──────────────────────────────────────────────────────
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: 'rgba(255,255,255,0.95)',
      backdropFilter: 'blur(12px)',
      border: '1px solid rgba(0,0,0,0.06)',
      borderRadius: 12,
      padding: '10px 14px',
      boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
      minWidth: 140,
    }}>
      {label && <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6, fontWeight: 600, letterSpacing: '0.02em' }}>{label}</div>}
      {payload.map((p) => (
        <div key={p.dataKey} style={{ fontSize: 13, fontWeight: 700, color: p.color || '#0f172a', marginBottom: 2 }}>
          {p.name} : {fmt(p.value)}
        </div>
      ))}
    </div>
  );
}

function TreemapTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const data = payload[0].payload;
  if (!data) return null;
  return (
    <div style={{
      background: 'rgba(255,255,255,0.95)',
      backdropFilter: 'blur(12px)',
      border: '1px solid rgba(0,0,0,0.06)',
      borderRadius: 12,
      padding: '10px 14px',
      boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
      minWidth: 160,
    }}>
      <div style={{ fontSize: 12, color: '#0f172a', fontWeight: 700, marginBottom: 6 }}>{data.name}</div>
      <div style={{ fontSize: 13, fontWeight: 600, color: '#059669', marginBottom: 2 }}>
        Instances : <span style={{ fontWeight: 800 }}>{fmt(data.value)}</span>
      </div>
      <div style={{ fontSize: 13, fontWeight: 600, color: '#0ea5e9' }}>
        Valeur : <span style={{ fontWeight: 800 }}>{fmt(data.valeur)} DH</span>
      </div>
    </div>
  );
}

// ── sub-components ────────────────────────────────────────────────────────────
function KpiCard({ label, value, icon: Icon, accent, soft, unit }) {
  return (
    <div style={{
      border: '1px solid rgba(255, 255, 255, 0.7)',
      borderRadius: 24,
      padding: '20px 22px',
      background: `linear-gradient(135deg, ${soft} 0%, #ffffff 100%)`,
      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
      cursor: 'default',
      boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.04)',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      minHeight: 120,
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.transform = 'translateY(-4px)';
      e.currentTarget.style.boxShadow = `0 20px 30px -10px ${accent}25`;
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.transform = 'translateY(0)';
      e.currentTarget.style.boxShadow = '0 10px 25px -5px rgba(0, 0, 0, 0.04)';
    }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', width: '100%', marginBottom: 12 }}>
        <div style={{
          width: 42, height: 42, borderRadius: 12,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: `linear-gradient(135deg, ${accent}15 0%, ${accent}08 100%)`,
        }}>
          <Icon size={20} strokeWidth={2} color={accent} />
        </div>
      </div>
      <div style={{ marginTop: 'auto' }}>
        <p style={{
          fontFamily: "'Bricolage Grotesque', sans-serif",
          fontSize: 28,
          fontWeight: 800,
          lineHeight: 1,
          color: accent,
          margin: 0,
          fontFeatureSettings: '"tnum"',
        }}>
          {fmt(value)}
        </p>
        <p style={{
          fontSize: 11,
          fontWeight: 600,
          color: 'rgba(0,0,0,0.45)',
          marginTop: 6,
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          margin: '4px 0 0 0',
        }}>
          {label} {unit && <span style={{ fontSize: 9, opacity: 0.8 }}>({unit})</span>}
        </p>
      </div>
    </div>
  );
}

function GlowKpiCard({ label, value, icon: Icon, gradient, unit, suffix }) {
  const shadowColor = 'rgba(124, 58, 237, 0.25)';
  return (
    <div style={{
      borderRadius: 24,
      padding: '20px 22px',
      background: gradient,
      color: '#fff',
      position: 'relative',
      overflow: 'hidden',
      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
      cursor: 'default',
      boxShadow: `0 10px 25px -5px ${shadowColor}`,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      minHeight: 120,
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.transform = 'translateY(-4px)';
      e.currentTarget.style.boxShadow = `0 20px 30px -10px ${shadowColor}`;
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.transform = 'translateY(0)';
      e.currentTarget.style.boxShadow = `0 10px 25px -5px ${shadowColor}`;
    }}
    >
      <div style={{ position: 'absolute', top: -12, right: -12, width: 80, height: 80, borderRadius: '50%', background: 'rgba(255,255,255,0.08)', pointerEvents: 'none' }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', width: '100%', marginBottom: 12, position: 'relative', zIndex: 1 }}>
        <div style={{
          width: 42, height: 42, borderRadius: 12,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(255,255,255,0.18)',
          backdropFilter: 'blur(8px)',
        }}>
          <Icon size={22} color="#fff" strokeWidth={2} />
        </div>
      </div>
      <div style={{ marginTop: 'auto', position: 'relative', zIndex: 1 }}>
        <p style={{
          fontFamily: "'Bricolage Grotesque', sans-serif",
          fontSize: 28,
          fontWeight: 800,
          lineHeight: 1,
          color: '#fff',
          margin: 0,
          fontFeatureSettings: '"tnum"',
        }}>
          {typeof value === 'number' ? fmt(value) : value}{suffix && <span style={{ fontSize: 16, fontWeight: 600, marginLeft: 2, opacity: 0.85 }}>{suffix}</span>}
        </p>
        <p style={{
          fontSize: 11,
          fontWeight: 600,
          color: 'rgba(255,255,255,0.7)',
          marginTop: 6,
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          margin: '4px 0 0 0',
        }}>
          {label} {unit && <span style={{ fontSize: 9, opacity: 0.8 }}>({unit})</span>}
        </p>
      </div>
    </div>
  );
}

function SectionShell({ title, children, action }) {
  return (
    <div style={{
      border: '1px solid rgba(255, 255, 255, 0.7)',
      borderRadius: 24,
      background: 'rgba(255, 255, 255, 0.85)',
      backdropFilter: 'blur(12px)',
      overflow: 'hidden',
      boxShadow: '0 12px 32px rgba(15, 23, 42, 0.04)',
      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.transform = 'translateY(-2px)';
      e.currentTarget.style.boxShadow = '0 18px 40px rgba(15, 23, 42, 0.06)';
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.transform = 'translateY(0)';
      e.currentTarget.style.boxShadow = '0 12px 32px rgba(15, 23, 42, 0.04)';
    }}
    >
      {title && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '16px 20px',
          borderBottom: '1px solid rgba(0,0,0,0.04)',
          background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
        }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', letterSpacing: '0.01em', fontFamily: "'Bricolage Grotesque', sans-serif" }}>{title}</span>
          {action}
        </div>
      )}
      <div style={{ padding: 20 }}>{children}</div>
    </div>
  );
}

function TableShell({ columns, rows, empty = 'Aucune donnée.' }) {
  return (
    <div style={{ overflowX: 'auto', borderRadius: 16, border: '1px solid rgba(0,0,0,0.05)' }}>
      <table style={{ ...tableStyle, borderCollapse: 'collapse', width: '100%' }}>
        <thead>
          <tr style={{ background: '#fafbff' }}>
            {columns.map((c) => (
              <th key={c.key} style={{ ...thStyle, width: c.width, padding: '12px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)' }}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0
            ? <tr><td colSpan={columns.length} style={{ ...emptyCellStyle, padding: 24 }}>{empty}</td></tr>
            : rows.map((row, i) => (
              <tr key={i} style={{ ...bodyRowStyle, borderTop: '1px solid rgba(0,0,0,0.04)', transition: 'background 0.2s ease' }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(124, 58, 237, 0.04)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
              >
                {columns.map((c) => (
                  <td key={c.key} style={{ ...tdStyle, padding: '12px 16px' }}>{row[c.key]}</td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

function AlertBadge({ isAlert }) {
  return isAlert
    ? <span style={{ ...pillBase, background: '#fee2e2', color: '#991b1b' }}>⚠ Alerte</span>
    : <span style={{ ...pillBase, background: '#dcfce7', color: '#166534' }}>OK</span>;
}

function FilterBar({ children }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', padding: '12px 16px', background: '#f8fafc', borderBottom: '1px solid #e5e7eb' }}>
      {children}
    </div>
  );
}

function FieldLabel({ label, children }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600, color: '#475569' }}>
      {label}
      {children}
    </label>
  );
}

function ProgressBar({ value, max, color, height = 8 }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div style={{ width: '100%', height, borderRadius: height, background: '#f1f5f9', overflow: 'hidden' }}>
      <div style={{
        width: `${pct}%`,
        height: '100%',
        borderRadius: height,
        background: `linear-gradient(90deg, ${color}, ${color}cc)`,
        transition: 'width 0.8s cubic-bezier(0.4, 0, 0.2, 1)',
      }} />
    </div>
  );
}

// ── main page ─────────────────────────────────────────────────────────────────
export default function ReportingPage() {
  const currentYear = new Date().getFullYear();

  const [mainTab, setMainTab] = useState('demandes');
  const [stockSubTab, setStockSubTab] = useState('instantane');

  const [periodicForm, setPeriodicForm] = useState({ id_ressource: '', date_debut: '', date_fin: '', unite: 'mois' });
  const [periodicSubmitted, setPeriodicSubmitted] = useState(false);

  const [selectedYear, setSelectedYear] = useState(currentYear);

  const [achatsFilters, setAchatsFilters] = useState({ date_debut: '', date_fin: '', type_acquisition: '', entite: '' });

  // ── Demandes filters ──────────────────────────────────────────────────────
  const [demandesYear, setDemandesYear] = useState(currentYear);
  const [demandesService, setDemandesService] = useState('');
  const [demandesUrgence, setDemandesUrgence] = useState('');

  // ── Décharges filters ─────────────────────────────────────────────────────
  const [dechargesYear, setDechargesYear] = useState(currentYear);
  const [dechargesService, setDechargesService] = useState('');

  // ── Retours filters ───────────────────────────────────────────────────────
  const [retoursYear, setRetoursYear] = useState(currentYear);
  const [retoursService, setRetoursService] = useState('');

  // ── queries ────────────────────────────────────────────────────────────────
  const stockInstantaneQuery = useQuery({
    queryKey: ['reporting', 'stock', 'instantane'],
    queryFn: getStockInstantane,
    staleTime: STALE_TIME,
  });
  const ressourcesQuery = useQuery({
    queryKey: ['resources', 'ressources', 'reporting'],
    queryFn: getRessources,
    staleTime: 60_000,
  });
  const stockPeriodiqueQuery = useQuery({
    queryKey: ['reporting', 'stock', 'periodique', periodicForm],
    queryFn: () => getStockPeriodique(periodicForm),
    enabled: periodicSubmitted && !!periodicForm.id_ressource,
    staleTime: STALE_TIME,
  });
  const bilanAnnuelQuery = useQuery({
    queryKey: ['reporting', 'bilan-annuel', selectedYear],
    queryFn: () => getBilanAnnuel(selectedYear),
    enabled: mainTab === 'bilan',
    staleTime: STALE_TIME,
  });
  const bilanMonthlyQuery = useQuery({
    queryKey: ['reporting', 'bilan-monthly', selectedYear],
    queryFn: () => getStatistiquesAchats({ date_debut: `${selectedYear}-01-01`, date_fin: `${selectedYear}-12-31` }),
    enabled: mainTab === 'bilan',
    staleTime: STALE_TIME,
  });
  const achatsStatsQuery = useQuery({
    queryKey: ['reporting', 'statistiques-achats', achatsFilters],
    queryFn: () => getStatistiquesAchats(achatsFilters),
    enabled: mainTab === 'achats',
    staleTime: STALE_TIME,
  });
  const marchesQuery = useQuery({
    queryKey: ['procurement', 'marches', 'reporting'],
    queryFn: getMarches,
    enabled: mainTab === 'achats',
    staleTime: STALE_TIME,
  });
  const lotsQuery = useQuery({
    queryKey: ['procurement', 'lots', 'reporting'],
    queryFn: () => getLots(),
    enabled: mainTab === 'achats',
    staleTime: STALE_TIME,
  });

  // ── Demandes query ────────────────────────────────────────────────────────
  const demandesStatsQuery = useQuery({
    queryKey: ['reporting', 'statistiques-demandes', demandesYear, demandesService, demandesUrgence],
    queryFn: () => getStatistiquesDemandes({
      annee: demandesYear,
      ...(demandesService ? { service: demandesService } : {}),
      ...(demandesUrgence ? { urgence: demandesUrgence } : {}),
    }),
    enabled: mainTab === 'demandes',
    staleTime: STALE_TIME,
  });

  // ── Décharges query ───────────────────────────────────────────────────────
  const dechargesStatsQuery = useQuery({
    queryKey: ['reporting', 'statistiques-decharges', dechargesYear, dechargesService],
    queryFn: () => getStatistiquesDecharges({
      annee: dechargesYear,
      ...(dechargesService ? { service: dechargesService } : {}),
    }),
    enabled: mainTab === 'decharges',
    staleTime: STALE_TIME,
  });

  // ── Retours query ─────────────────────────────────────────────────────────
  const retoursStatsQuery = useQuery({
    queryKey: ['reporting', 'statistiques-retours', retoursYear, retoursService],
    queryFn: () => getStatistiquesRetours({
      annee: retoursYear,
      ...(retoursService ? { service: retoursService } : {}),
    }),
    enabled: mainTab === 'retours',
    staleTime: STALE_TIME,
  });

  // ── Inventaire query ──────────────────────────────────────────────────────
  const inventaireStatsQuery = useQuery({
    queryKey: ['reporting', 'statistiques-inventaire'],
    queryFn: getStatistiquesInventaire,
    enabled: mainTab === 'inventaire',
    staleTime: STALE_TIME,
  });

  // ── derived data ───────────────────────────────────────────────────────────
  const rawInstantane = stockInstantaneQuery.data?.data || {};
  const consommables  = rawInstantane.consommables || [];
  const bienInventaire = rawInstantane.bienInventaire ?? rawInstantane.bien_inventaire ?? [];

  const consAlertCount = consommables.filter((r) => {
    const qty   = pick(r.quantiteDisponible, r.quantite_disponible);
    const seuil = pick(r.seuilAlerte, r.seuil_alerte, null);
    return seuil !== null && qty <= seuil;
  }).length;

  const periodicChartData = useMemo(() => {
    const p = stockPeriodiqueQuery.data?.data;
    if (!p) return [];
    return (p.labels || []).map((label, i) => ({
      periode: label,
      entrees: Number((p.entrees || [])[i] || 0),
      sorties: Number((p.sorties || [])[i] || 0),
    }));
  }, [stockPeriodiqueQuery.data?.data]);

  const bilanData = bilanAnnuelQuery.data?.data;
  const bilanSummary = useMemo(() => {
    const mouvements = bilanData?.mouvements || {};
    const entrees = mouvements.entreesParCategorie ?? mouvements.entrees_par_categorie ?? [];
    const sorties = mouvements.sortiesParCategorie ?? mouvements.sorties_par_categorie ?? [];
    return {
      totalAcquisitions: sumKey(entrees, 'total'),
      totalSorties:      sumKey(sorties, 'total'),
      totalDonations:    Number(bilanData?.donations || 0),
      rebuts:            Number(bilanData?.rebuts || 0),
      transferts:        Number(bilanData?.transferts || 0),
    };
  }, [bilanData]);

  const bilanMonthlyData = (bilanMonthlyQuery.data?.data?.data || []).map((item) => ({
    mois:  item.mois,
    total: Number(item.total || 0),
  }));

  const entitePieData = useMemo(() => {
    const rows = bilanData?.consommationParEntite ?? bilanData?.consommation_par_entite ?? [];
    const map = new Map([['Médecine', 0], ['Pharmacie', 0], ['Dentaire', 0], ['Admin', 0], ['Labos', 0]]);
    rows.forEach((row) => {
      const type = String(row.typeService ?? row.type_service ?? '').toLowerCase();
      const qty  = Number(row.totalAccorde ?? row.total_accorde ?? row.totalDemande ?? row.total_demande ?? 0);
      if (type === 'chu')          map.set('Médecine',  map.get('Médecine')  + qty);
      else if (type === 'pharmacie') map.set('Pharmacie', map.get('Pharmacie') + qty);
      else if (type === 'dentaire')  map.set('Dentaire',  map.get('Dentaire')  + qty);
      else if (type === 'labo')      map.set('Labos',     map.get('Labos')     + qty);
      else                           map.set('Admin',     map.get('Admin')     + qty);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [bilanData]);

  const bilanMarches = bilanData?.marches || {};

  const achatsBarData = (achatsStatsQuery.data?.data?.data || []).map((item) => ({
    mois:  item.mois,
    total: Number(item.total || 0),
  }));

  const topData = useMemo(() => {
    const marchesList = marchesQuery.data?.data?.results ?? marchesQuery.data?.data ?? [];
    const lotsList    = lotsQuery.data?.data    || [];

    const filteredMarches = marchesList.filter((m) => {
      const dc   = m.dateCreation ?? m.date_creation;
      const type = m.typeAcquisition ?? m.type_acquisition;
      if (!inDateRange(dc, achatsFilters.date_debut, achatsFilters.date_fin)) return false;
      if (achatsFilters.type_acquisition && type !== achatsFilters.type_acquisition) return false;
      return true;
    });

    const marcheIds = new Set(filteredMarches.map((m) => Number(m.idMarche ?? m.id_marche)));
    const filteredLots = lotsList.filter((lot) => marcheIds.has(Number(lot.idMarche ?? lot.id_marche)));

    const articleMap = new Map();
    filteredLots.forEach((lot) => {
      const key = lot.designation || lot.ressource?.designation || `Lot #${lot.idLot ?? lot.id_lot}`;
      const qty = Number(lot.quantiteCommandee ?? lot.quantite_commandee ?? 0);
      articleMap.set(key, (articleMap.get(key) || 0) + qty);
    });

    const topArticles = Array.from(articleMap.entries())
      .map(([designation, volume]) => ({ designation, volume }))
      .sort((a, b) => b.volume - a.volume).slice(0, 10);

    const lotsByMarche = filteredLots.reduce((acc, lot) => {
      const id = Number(lot.idMarche ?? lot.id_marche);
      acc.set(id, (acc.get(id) || 0) + Number(lot.quantiteCommandee ?? lot.quantite_commandee ?? 0));
      return acc;
    }, new Map());

    const fournMap = new Map();
    filteredMarches.forEach((m) => {
      const nom    = m.fournisseur?.nomSociete ?? m.fournisseur?.nom_societe ?? 'Non défini';
      const volume = lotsByMarche.get(Number(m.idMarche ?? m.id_marche)) || 0;
      fournMap.set(nom, (fournMap.get(nom) || 0) + volume);
    });
    const topFournisseurs = Array.from(fournMap.entries())
      .map(([fournisseur, volume]) => ({ fournisseur, volume }))
      .sort((a, b) => b.volume - a.volume).slice(0, 5);

    return { topArticles, topFournisseurs };
  }, [marchesQuery.data?.data, lotsQuery.data?.data, achatsFilters.date_debut, achatsFilters.date_fin, achatsFilters.type_acquisition]);

  // ── Demandes derived data ─────────────────────────────────────────────────
  const demandesData = demandesStatsQuery.data?.data || {};
  const demandesKpis = demandesData.kpis || {};
  const demandesEvolution = demandesData.evolution_mensuelle || demandesData.evolutionMensuelle || [];
  const demandesStatut = demandesData.repartition_statut || demandesData.repartitionStatut || [];
  const demandesUrgenceData = demandesData.repartition_urgence || demandesData.repartitionUrgence || [];
  const demandesParService = demandesData.par_service || demandesData.parService || [];
  const demandesTopRessources = demandesData.top_ressources || demandesData.topRessources || [];
  const demandesServicesList = demandesData.services || [];

  const statutPieData = demandesStatut.map((s) => ({
    name: s.label,
    value: s.count,
    statut: s.statut,
  })).filter((d) => d.value > 0);

  const urgencePieData = demandesUrgenceData.map((u) => ({
    name: URGENCE_LABELS[u.urgence] || u.urgence,
    value: u.count,
    urgence: u.urgence,
  })).filter((d) => d.value > 0);

  // ── Décharges derived data ────────────────────────────────────────────────
  const dechargesData = dechargesStatsQuery.data?.data || {};
  const dechargesKpis = dechargesData.kpis || {};
  const dechargesEvolution = (dechargesData.evolutionMensuelle || dechargesData.evolution_mensuelle || []).map((m) => ({
    mois: m.mois,
    generee: Number(m.generee ?? 0),
    en_attente_signature: Number(m.enAttenteSignature ?? m.en_attente_signature ?? 0),
    signee: Number(m.signee ?? 0),
    livree: Number(m.livree ?? 0),
  }));
  const dechargesDelaiEvolution = (dechargesData.delaiEvolution || dechargesData.delai_evolution || []).map((d) => ({
    mois: d.mois,
    delai: Number(d.delai ?? 0),
  }));
  const dechargesParService = (dechargesData.parService || dechargesData.par_service || []).map((s) => ({
    nom_service: s.nomService ?? s.nom_service,
    total: Number(s.total ?? 0),
  }));
  const dechargesRepartitionLignes = (dechargesData.repartitionLignes || dechargesData.repartition_lignes || []).map((l) => ({
    type_ligne: l.typeLigne ?? l.type_ligne,
    total: Number(l.total ?? l.quantiteTotale ?? l.quantite_totale ?? 0),
  }));
  const dechargesPipeline = dechargesData.pipeline || [];
  const dechargesServicesList = dechargesData.services || [];

  const dechargesTypePieData = dechargesRepartitionLignes.map((l) => ({
    name: l.type_ligne === 'bien_inventaire' ? 'Biens Inventaire' : 'Consommables',
    value: Number(l.total || 0),
  })).filter((d) => d.value > 0);

  // ── Retours derived data ──────────────────────────────────────────────────
  const retoursData = retoursStatsQuery.data?.data || {};
  const retoursKpis = retoursData.kpis || {};
  const retoursEvolution = (retoursData.evolutionMensuelle || retoursData.evolution_mensuelle || []).map((r) => ({
    mois: r.mois,
    total: Number(r.total ?? 0),
  }));
  const retoursRepartitionMotif = (retoursData.repartitionMotif || retoursData.repartition_motif || []).map((m) => ({
    motif_retour: m.motifRetour ?? m.motif_retour,
    count: Number(m.count ?? 0),
  }));
  const retoursRepartitionDecision = (retoursData.repartitionDecision || retoursData.repartition_decision || []).map((d) => ({
    decision: d.decision,
    count: Number(d.count ?? 0),
  }));
  const retoursTopRessources = (retoursData.topRessources || retoursData.top_ressources || []).map((r) => ({
    designation: r.designation,
    total: Number(r.total ?? 0),
  }));
  const retoursServicesList = retoursData.services || [];

  // Motif Labels Mapping
  const MOTIF_LABELS = {
    panne: 'Panne',
    inutilise: 'Inutilisé',
    endommage: 'Endommagé',
    autre: 'Autre',
  };
  const motifPieData = retoursRepartitionMotif.map((m) => ({
    name: MOTIF_LABELS[m.motif_retour] || m.motif_retour,
    value: Number(m.count || 0),
    motif: m.motif_retour,
  })).filter((d) => d.value > 0);

  // Decision Labels Mapping
  const DECISION_LABELS = {
    hors_service: 'Hors Service',
    en_stock: 'Remis en Stock',
    repare: 'Réparé',
    debarras: 'Débarras',
    reaffecte: 'Réaffecté',
  };
  const DECISION_COLORS = {
    hors_service: '#ef4444',
    en_stock: '#10b981',
    repare: '#f59e0b',
    debarras: '#6b7280',
    reaffecte: '#3b82f6',
  };
  const decisionPieData = retoursRepartitionDecision.map((d) => ({
    name: DECISION_LABELS[d.decision] || d.decision,
    value: Number(d.count || 0),
    decision: d.decision,
  })).filter((d) => d.value > 0);

  // ── Inventaire derived data ───────────────────────────────────────────────
  const inventaireData = inventaireStatsQuery.data?.data || {};
  const inventaireKpis = inventaireData.kpis || {};
  const distributionStatut = inventaireData.distributionStatut ?? inventaireData.distribution_statut ?? [];
  const distributionEtat = inventaireData.distributionEtat ?? inventaireData.distribution_etat ?? [];
  const valeurParCategorie = inventaireData.valeurParCategorie ?? inventaireData.valeur_par_categorie ?? [];
  const ageParc = inventaireData.ageParc ?? inventaireData.age_parc ?? [];
  const tauxUtilisationRessource = inventaireData.tauxUtilisationRessource ?? inventaireData.taux_utilisation_ressource ?? [];
  const affectationParService = inventaireData.affectationParService ?? inventaireData.affectation_par_service ?? [];

  const ressources = ressourcesQuery.data?.data || [];
  const activeTab = TABS.find((t) => t.key === mainTab);

  return (
    <div style={pageStyle}>

      {/* ── Tab bar ─────────────────────────────────────────────────────── */}
      <div style={tabsRowStyle}>
        {TABS.map((tab) => {
          const active = tab.key === mainTab;
          return (
            <button key={tab.key} type="button"
              onClick={() => setMainTab(tab.key)}
              style={{
                ...tabBtnStyle,
                ...(active ? {
                  borderColor: tab.accent,
                  background: `linear-gradient(135deg, ${tab.soft} 0%, #fff 100%)`,
                  color: tab.accent,
                  boxShadow: `0 8px 20px ${tab.accent}15`,
                  fontWeight: 700,
                } : {}),
              }}
              onMouseEnter={(e) => {
                if (!active) {
                  e.currentTarget.style.borderColor = tab.accent;
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.8)';
                  e.currentTarget.style.color = tab.accent;
                  e.currentTarget.style.boxShadow = `0 4px 12px ${tab.accent}08`;
                }
              }}
              onMouseLeave={(e) => {
                if (!active) {
                  e.currentTarget.style.borderColor = 'rgba(0,0,0,0.06)';
                  e.currentTarget.style.background = '#fff';
                  e.currentTarget.style.color = '#475569';
                  e.currentTarget.style.boxShadow = '0 2px 6px rgba(0,0,0,0.02)';
                }
              }}>
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ══════════════════════ STATISTIQUES DEMANDES ═══════════════════════ */}
      {mainTab === 'demandes' && (
        <div style={contentGrid}>
          {/* ── Filters ──────────────────────────────────────────────────── */}
          <SectionShell title="Filtres">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
              <FieldLabel label="Année">
                <input type="number" style={{ ...inputStyle, width: 110 }}
                  value={demandesYear}
                  onChange={(e) => setDemandesYear(Number(e.target.value || currentYear))} />
              </FieldLabel>
              <FieldLabel label="Service">
                <select style={{ ...inputStyle, minWidth: 200 }}
                  value={demandesService}
                  onChange={(e) => setDemandesService(e.target.value)}>
                  <option value="">Tous les services</option>
                  {demandesServicesList.map((s) => (
                    <option key={s.idService ?? s.id_service} value={s.idService ?? s.id_service}>
                      {s.nomService ?? s.nom_service}
                    </option>
                  ))}
                </select>
              </FieldLabel>
              <FieldLabel label="Urgence">
                <select style={inputStyle} value={demandesUrgence}
                  onChange={(e) => setDemandesUrgence(e.target.value)}>
                  <option value="">Toutes</option>
                  <option value="normal">Normal</option>
                  <option value="moyen">Moyen</option>
                  <option value="urgent">Urgent</option>
                </select>
              </FieldLabel>
              {(demandesService || demandesUrgence) && (
                <button type="button"
                  style={{ ...primaryBtnStyle, background: '#f1f5f9', color: '#334155', border: '1px solid #dbe4ee' }}
                  onClick={() => { setDemandesService(''); setDemandesUrgence(''); }}>
                  Réinitialiser
                </button>
              )}
            </div>
          </SectionShell>

          {/* ── Hero KPIs (gradient cards) ────────────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 14 }}>
            <GlowKpiCard
              label="Total Demandes"
              value={demandesKpis.total || 0}
              icon={ClipboardList}
              gradient="linear-gradient(135deg, #e85d04 0%, #f97316 50%, #fb923c 100%)"
              unit={`Année ${demandesData.annee || demandesYear}`}
            />
            <GlowKpiCard
              label="Taux Traitement"
              value={demandesKpis.taux_traitement ?? demandesKpis.tauxTraitement ?? 0}
              icon={CheckCircle2}
              gradient="linear-gradient(135deg, #059669 0%, #10b981 50%, #34d399 100%)"
              suffix="%"
            />
            <GlowKpiCard
              label="Taux Satisfaction"
              value={demandesKpis.taux_satisfaction ?? demandesKpis.tauxSatisfaction ?? 0}
              icon={Target}
              gradient="linear-gradient(135deg, #4f46e5 0%, #6366f1 50%, #818cf8 100%)"
              suffix="%"
            />
            <GlowKpiCard
              label="Délai Moyen"
              value={demandesKpis.delai_moyen ?? demandesKpis.delaiMoyen ?? '—'}
              icon={Timer}
              gradient="linear-gradient(135deg, #7c3aed 0%, #8b5cf6 50%, #a78bfa 100%)"
              suffix={demandesKpis.delai_moyen != null ? 'j' : ''}
            />
          </div>

          {/* ── Secondary KPIs ───────────────────────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0,1fr))', gap: 12 }}>
            <KpiCard label="En cours" value={demandesKpis.en_cours ?? demandesKpis.enCours ?? 0} icon={Clock} accent="#f59e0b" soft="#fffbeb" unit="en attente" />
            <KpiCard label="Traitées" value={demandesKpis.traite ?? 0} icon={CheckCircle2} accent="#16a34a" soft="#f0fdf4" unit="validées" />
            <KpiCard label="Refusées" value={demandesKpis.refuse ?? 0} icon={XCircle} accent="#ef4444" soft="#fef2f2" unit="refusées" />
            <KpiCard label="Qté Demandée" value={demandesKpis.total_demandee ?? demandesKpis.totalDemandee ?? 0} icon={Package} accent="#0C447C" soft="#E6F1FB" unit="unités" />
            <KpiCard label="Qté Accordée" value={demandesKpis.total_accordee ?? demandesKpis.totalAccordee ?? 0} icon={Gift} accent="#0d9488" soft="#f0fdfa" unit="unités" />
          </div>

          {/* ── Evolution mensuelle + Répartition par statut ──────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 14 }}>
            <SectionShell title={`Évolution mensuelle — ${demandesData.annee || demandesYear}`}>
              {demandesEvolution.length === 0
                ? <div style={emptyChartStyle}>Aucune demande pour cette année.</div>
                : (
                  <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer>
                      <AreaChart data={demandesEvolution} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                        <defs>
                          <linearGradient id="gTotal" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#e85d04" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="#e85d04" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="gTraite" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#16a34a" stopOpacity={0.15} />
                            <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="gRefuse" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.15} />
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="mois" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                        <Tooltip content={<ChartTooltip />} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Area type="monotone" dataKey="total" name="Total" stroke="#e85d04" strokeWidth={2.5} fill="url(#gTotal)" />
                        <Area type="monotone" dataKey="traite" name="Traitées" stroke="#16a34a" strokeWidth={2} fill="url(#gTraite)" />
                        <Area type="monotone" dataKey="refuse" name="Refusées" stroke="#ef4444" strokeWidth={2} fill="url(#gRefuse)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
            </SectionShell>

            <SectionShell title="Répartition par statut">
              {statutPieData.length === 0
                ? <div style={emptyChartStyle}>Aucune donnée.</div>
                : (
                  <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={statutPieData} dataKey="value" nameKey="name"
                          cx="50%" cy="45%" outerRadius={85} innerRadius={45}
                          paddingAngle={4} cornerRadius={4}>
                          {statutPieData.map((entry) => (
                            <Cell key={entry.statut} fill={DEMANDE_STATUS_COLORS[entry.statut] || '#94a3b8'} />
                          ))}
                        </Pie>
                        <Tooltip content={<ChartTooltip />} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
            </SectionShell>
          </div>

          {/* ── Urgence distribution + Top Ressources ────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 14 }}>
            <SectionShell title="Répartition par urgence">
              {urgencePieData.length === 0
                ? <div style={emptyChartStyle}>Aucune donnée.</div>
                : (
                  <div style={{ display: 'grid', gap: 14, padding: '8px 0' }}>
                    {urgencePieData.map((u) => {
                      const total = demandesKpis.total || 1;
                      const pct = Math.round((u.value / total) * 100);
                      const color = URGENCE_COLORS[u.urgence] || '#94a3b8';
                      return (
                        <div key={u.urgence}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div style={{ width: 10, height: 10, borderRadius: 3, background: color }} />
                              <span style={{ fontSize: 13, fontWeight: 600, color: '#334155' }}>{u.name}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span style={{ fontSize: 14, fontWeight: 800, color }}>{u.value}</span>
                              <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600 }}>({pct}%)</span>
                            </div>
                          </div>
                          <ProgressBar value={u.value} max={total} color={color} height={10} />
                        </div>
                      );
                    })}
                  </div>
                )}
            </SectionShell>

            <SectionShell title="Top 10 — Ressources les plus demandées">
              <TableShell
                empty="Aucune ressource demandée."
                columns={[
                  { key: 'rang', label: '#', width: 36 },
                  { key: 'designation', label: 'Ressource' },
                  { key: 'demandee', label: 'Qté Demandée', width: 120 },
                  { key: 'accordee', label: 'Qté Accordée', width: 120 },
                  { key: 'taux', label: 'Satisfaction', width: 110 },
                ]}
                rows={demandesTopRessources.map((row, i) => {
                  const dem = Number(row.total_demandee_res ?? row.totalDemandeeRes ?? 0);
                  const acc = Number(row.total_accordee_res ?? row.totalAccordeeRes ?? 0);
                  const taux = dem > 0 ? Math.round((acc / dem) * 100) : 0;
                  return {
                    rang: <span style={{ color: '#94a3b8', fontSize: 12, fontWeight: 700 }}>{i + 1}</span>,
                    designation: row.designation,
                    demandee: <span style={{ fontWeight: 700, color: '#e85d04' }}>{fmt(dem)}</span>,
                    accordee: <span style={{ fontWeight: 700, color: '#16a34a' }}>{fmt(acc)}</span>,
                    taux: (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <ProgressBar value={taux} max={100} color={taux >= 80 ? '#16a34a' : taux >= 50 ? '#f59e0b' : '#ef4444'} height={6} />
                        <span style={{ fontSize: 12, fontWeight: 700, color: taux >= 80 ? '#16a34a' : taux >= 50 ? '#f59e0b' : '#ef4444', minWidth: 36 }}>{taux}%</span>
                      </div>
                    ),
                  };
                })}
              />
            </SectionShell>
          </div>

          {/* ── Par service breakdown ─────────────────────────────────────── */}
          <SectionShell title="Demandes par service">
            <TableShell
              empty="Aucune donnée par service."
              columns={[
                { key: 'service', label: 'Service' },
                { key: 'total', label: 'Total', width: 80 },
                { key: 'traite', label: 'Traitées', width: 90 },
                { key: 'refuse', label: 'Refusées', width: 90 },
                { key: 'taux', label: 'Taux traitement', width: 160 },
              ]}
              rows={demandesParService.map((row) => {
                const t = Number(row.total || 0);
                const tr = Number(row.nb_traite ?? row.nbTraite ?? 0);
                const ref = Number(row.nb_refuse ?? row.nbRefuse ?? 0);
                const pct = t > 0 ? Math.round((tr / t) * 100) : 0;
                return {
                  service: <span style={{ fontWeight: 600 }}>{row.nom_service ?? row.nomService ?? '—'}</span>,
                  total: <span style={{ fontWeight: 700, color: '#0f172a' }}>{fmt(t)}</span>,
                  traite: <span style={{ fontWeight: 600, color: '#16a34a' }}>{fmt(tr)}</span>,
                  refuse: <span style={{ fontWeight: 600, color: '#ef4444' }}>{fmt(ref)}</span>,
                  taux: (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <ProgressBar value={pct} max={100} color={pct >= 80 ? '#16a34a' : pct >= 50 ? '#f59e0b' : '#ef4444'} height={8} />
                      <span style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: pct >= 80 ? '#16a34a' : pct >= 50 ? '#f59e0b' : '#ef4444',
                        minWidth: 36,
                      }}>{pct}%</span>
                    </div>
                  ),
                };
              })}
            />
          </SectionShell>
        </div>
      )}

      {/* ══════════════════════ ANALYTICS DÉCHARGES & SIGNATURES ════════════ */}
      {mainTab === 'decharges' && (
        <div style={contentGrid}>
          {/* ── Filters ──────────────────────────────────────────────────── */}
          <SectionShell title="Filtres">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
              <FieldLabel label="Année">
                <input type="number" style={{ ...inputStyle, width: 110 }}
                  value={dechargesYear}
                  onChange={(e) => setDechargesYear(Number(e.target.value || currentYear))} />
              </FieldLabel>
              <FieldLabel label="Service">
                <select style={{ ...inputStyle, minWidth: 200 }}
                  value={dechargesService}
                  onChange={(e) => setDechargesService(e.target.value)}>
                  <option value="">Tous les services</option>
                  {dechargesServicesList.map((s) => (
                    <option key={s.idService ?? s.id_service} value={s.idService ?? s.id_service}>
                      {s.nomService ?? s.nom_service}
                    </option>
                  ))}
                </select>
              </FieldLabel>
              {dechargesService && (
                <button type="button"
                  style={{ ...primaryBtnStyle, background: '#f1f5f9', color: '#334155', border: '1px solid #dbe4ee' }}
                  onClick={() => setDechargesService('')}>
                  Réinitialiser
                </button>
              )}
            </div>
          </SectionShell>

          {/* ── Hero KPIs (gradient cards) ────────────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 14 }}>
            <GlowKpiCard
              label="Total Décharges"
              value={dechargesKpis.total || 0}
              icon={FileText}
              gradient="linear-gradient(135deg, #4f46e5 0%, #6366f1 50%, #818cf8 100%)"
              unit={`Année ${dechargesData.annee || dechargesYear}`}
            />
            <GlowKpiCard
              label="En attente signature"
              value={dechargesKpis.en_attente_signature ?? dechargesKpis.enAttenteSignature ?? 0}
              icon={Edit}
              gradient="linear-gradient(135deg, #d97706 0%, #f59e0b 50%, #fbbf24 100%)"
              unit="décharges"
            />
            <GlowKpiCard
              label="Livrées ce mois"
              value={dechargesKpis.livrees_ce_mois ?? dechargesKpis.livreesCeMois ?? 0}
              icon={Truck}
              gradient="linear-gradient(135deg, #059669 0%, #10b981 50%, #34d399 100%)"
              unit="décharges"
            />
            <GlowKpiCard
              label="Délai moyen de signature"
              value={dechargesKpis.delai_moyen ?? dechargesKpis.delaiMoyen ?? '—'}
              icon={Timer}
              gradient="linear-gradient(135deg, #7c3aed 0%, #8b5cf6 50%, #a78bfa 100%)"
              suffix={(dechargesKpis.delai_moyen ?? dechargesKpis.delaiMoyen) != null ? ' j' : ''}
            />
          </div>

          {/* ── Monthly Flow + Pie Chart ──────────────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 14 }}>
            <SectionShell title={`Flux de décharges par mois — ${dechargesData.annee || dechargesYear}`}>
              {dechargesEvolution.length === 0
                ? <div style={emptyChartStyle}>Aucune décharge pour cette année.</div>
                : (
                  <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer>
                      <BarChart data={dechargesEvolution} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                        <XAxis dataKey="mois" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                        <Tooltip content={<ChartTooltip />} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="generee" name="Générées (en attente)" stackId="a" fill="#f59e0b" />
                        <Bar dataKey="signee" name="Signées" stackId="a" fill="#10b981" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
            </SectionShell>

            <SectionShell title="Répartition Consommable vs Bien Inventaire">
              {dechargesTypePieData.length === 0
                ? <div style={emptyChartStyle}>Aucune donnée.</div>
                : (
                  <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={dechargesTypePieData} dataKey="value" nameKey="name"
                          cx="50%" cy="45%" outerRadius={85} innerRadius={45}
                          paddingAngle={4} cornerRadius={4}>
                          <Cell fill="#0C447C" />
                          <Cell fill="#7c3aed" />
                        </Pie>
                        <Tooltip content={<ChartTooltip />} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
            </SectionShell>
          </div>

          {/* ── Signature Delay + Pipeline ────────────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 14 }}>
            <SectionShell title="Délai moyen de signature par mois (jours)">
              {dechargesDelaiEvolution.length === 0
                ? <div style={emptyChartStyle}>Aucune décharge signée pour cette période.</div>
                : (
                  <div style={{ width: '100%', height: 280 }}>
                    <ResponsiveContainer>
                      <AreaChart data={dechargesDelaiEvolution} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                        <defs>
                          <linearGradient id="gDelai" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                        <XAxis dataKey="mois" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                        <Tooltip content={<ChartTooltip />} />
                        <Area type="monotone" dataKey="delai" name="Délai moyen (jours)" stroke="#7c3aed" strokeWidth={2.5} fill="url(#gDelai)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
            </SectionShell>

            <SectionShell title="Pipeline Décharges">
              {dechargesPipeline.length === 0
                ? <div style={emptyChartStyle}>Aucune donnée.</div>
                : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 18, padding: '10px 0' }}>
                    {dechargesPipeline.map((p, index) => {
                      const totalVal = dechargesPipeline[0]?.count || 1;
                      const pct = totalVal > 0 ? Math.round((p.count / totalVal) * 100) : 0;
                      const stageColors = ['#6366f1', '#3b82f6', '#10b981'];
                      const stageBg = ['#eef2ff', '#eff6ff', '#ecfdf5'];
                      return (
                        <div key={p.stage} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                          <div style={{
                            width: 38, height: 38, borderRadius: '50%',
                            background: stageBg[index], color: stageColors[index],
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontWeight: 800, fontSize: 14, border: `2px solid ${stageColors[index]}40`
                          }}>
                            {index + 1}
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                              <span style={{ fontSize: 13, fontWeight: 700, color: '#334155' }}>{p.stage}</span>
                              <span style={{ fontSize: 13, fontWeight: 800, color: stageColors[index] }}>
                                {p.count} <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600 }}>({pct}%)</span>
                              </span>
                            </div>
                            <ProgressBar value={p.count} max={totalVal} color={stageColors[index]} height={8} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
            </SectionShell>
          </div>

          {/* ── Service Volume (Horizontal Bar Chart) ─────────────────────── */}
          <SectionShell title="Volume de décharges par service destinataire">
            {dechargesParService.length === 0
              ? <div style={emptyChartStyle}>Aucune donnée.</div>
              : (
                <div style={{ width: '100%', height: 300 }}>
                  <ResponsiveContainer>
                    <BarChart data={dechargesParService} layout="vertical" margin={{ top: 8, right: 16, bottom: 0, left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="nom_service" tick={{ fontSize: 11, fill: '#475569', fontWeight: 600 }} width={120} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="total" name="Volume" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={16} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
          </SectionShell>
        </div>
      )}

      {/* ══════════════════════ ANALYTICS RETOURS MATÉRIEL ══════════════════ */}
      {mainTab === 'retours' && (
        <div style={contentGrid}>
          {/* ── Filters ──────────────────────────────────────────────────── */}
          <SectionShell title="Filtres">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
              <FieldLabel label="Année">
                <input type="number" style={{ ...inputStyle, width: 110 }}
                  value={retoursYear}
                  onChange={(e) => setRetoursYear(Number(e.target.value || currentYear))} />
              </FieldLabel>
              <FieldLabel label="Service">
                <select style={{ ...inputStyle, minWidth: 200 }}
                  value={retoursService}
                  onChange={(e) => setRetoursService(e.target.value)}>
                  <option value="">Tous les services</option>
                  {retoursServicesList.map((s) => (
                    <option key={s.idService ?? s.id_service} value={s.idService ?? s.id_service}>
                      {s.nomService ?? s.nom_service}
                    </option>
                  ))}
                </select>
              </FieldLabel>
              {retoursService && (
                <button type="button"
                  style={{ ...primaryBtnStyle, background: '#f1f5f9', color: '#334155', border: '1px solid #dbe4ee' }}
                  onClick={() => setRetoursService('')}>
                  Réinitialiser
                </button>
              )}
            </div>
          </SectionShell>

          {/* ── Hero KPIs (gradient cards) ────────────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 14 }}>
            <GlowKpiCard
              label="Total Retours (ce mois)"
              value={retoursKpis.total_ce_mois ?? retoursKpis.totalCeMois ?? 0}
              icon={RotateCcw}
              gradient="linear-gradient(135deg, #db2777 0%, #ec4899 50%, #f472b6 100%)"
              unit={`Année ${retoursData.annee || retoursYear}`}
            />
            <GlowKpiCard
              label="Retours en attente"
              value={retoursKpis.en_attente ?? retoursKpis.enAttente ?? 0}
              icon={Clock}
              gradient="linear-gradient(135deg, #d97706 0%, #f59e0b 50%, #fbbf24 100%)"
              unit="retours"
            />
            <GlowKpiCard
              label="Taux de réparation"
              value={retoursKpis.taux_reparation ?? retoursKpis.tauxReparation ?? 0}
              icon={Wrench}
              gradient="linear-gradient(135deg, #7c3aed 0%, #8b5cf6 50%, #a78bfa 100%)"
              suffix="%"
            />
            <GlowKpiCard
              label="Taux de réutilisation"
              value={retoursKpis.taux_reutilisation ?? retoursKpis.tauxReutilisation ?? 0}
              icon={RefreshCw}
              gradient="linear-gradient(135deg, #059669 0%, #10b981 50%, #34d399 100%)"
              suffix="%"
            />
          </div>

          {/* ── Monthly Volume + Pie Motif ────────────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 14 }}>
            <SectionShell title={`Volume de retours par mois — ${retoursData.annee || retoursYear}`}>
              {retoursEvolution.length === 0
                ? <div style={emptyChartStyle}>Aucun retour pour cette année.</div>
                : (
                  <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer>
                      <BarChart data={retoursEvolution} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                        <XAxis dataKey="mois" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                        <Tooltip content={<ChartTooltip />} />
                        <Bar dataKey="total" name="Retours" fill="#db2777" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
            </SectionShell>

            <SectionShell title="Répartition par motif">
              {motifPieData.length === 0
                ? <div style={emptyChartStyle}>Aucune donnée.</div>
                : (
                  <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={motifPieData} dataKey="value" nameKey="name"
                          cx="50%" cy="45%" outerRadius={85} innerRadius={45}
                          paddingAngle={4} cornerRadius={4}>
                          {motifPieData.map((entry, i) => (
                            <Cell key={entry.motif} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip content={<ChartTooltip />} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
            </SectionShell>
          </div>

          {/* ── Decision Pie + Taux réaffectation Gauge ───────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 14 }}>
            <SectionShell title="Répartition par décision (matériel traité)">
              {decisionPieData.length === 0
                ? <div style={emptyChartStyle}>Aucune décision enregistrée.</div>
                : (
                  <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={decisionPieData} dataKey="value" nameKey="name"
                          cx="50%" cy="45%" outerRadius={85} innerRadius={45}
                          paddingAngle={4} cornerRadius={4}>
                          {decisionPieData.map((entry) => (
                            <Cell key={entry.decision} fill={DECISION_COLORS[entry.decision] || '#94a3b8'} />
                          ))}
                        </Pie>
                        <Tooltip content={<ChartTooltip />} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
            </SectionShell>

            <SectionShell title="Taux de réaffectation & remise en stock">
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', minHeight: 220 }}>
                <div style={{ position: 'relative', width: 140, height: 140 }}>
                  <svg width="140" height="140" viewBox="0 0 140 140">
                    <circle cx="70" cy="70" r="54" stroke="#f1f5f9" strokeWidth="10" fill="none" />
                    <circle cx="70" cy="70" r="54" stroke="#db2777" strokeWidth="10" fill="none"
                      strokeDasharray={2 * Math.PI * 54}
                      strokeDashoffset={2 * Math.PI * 54 * (1 - (retoursKpis.taux_reutilisation ?? retoursKpis.tauxReutilisation ?? 0) / 100)}
                      strokeLinecap="round"
                      transform="rotate(-90 70 70)"
                      style={{ transition: 'stroke-dashoffset 0.8s ease' }}
                    />
                  </svg>
                  <div style={{
                    position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
                  }}>
                    <span style={{ fontSize: 26, fontWeight: 800, color: '#db2777' }}>{retoursKpis.taux_reutilisation ?? retoursKpis.tauxReutilisation ?? 0}%</span>
                    <span style={{ fontSize: 9, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Réutilisé</span>
                  </div>
                </div>
                <div style={{ marginTop: 14, textAlign: 'center', fontSize: 12, color: '#475569', fontWeight: 500, padding: '0 8px' }}>
                  {retoursKpis.taux_reutilisation ?? retoursKpis.tauxReutilisation ?? 0}% des équipements retournés ont été réaffectés ou remis en stock.
                </div>
              </div>
            </SectionShell>
          </div>

          {/* ── Top returned resources ─────────────────────────────────────── */}
          <SectionShell title="Top 10 — Équipements les plus souvent retournés">
            {retoursTopRessources.length === 0
              ? <div style={emptyChartStyle}>Aucun retour enregistré.</div>
              : (
                <div style={{ width: '100%', height: 300 }}>
                  <ResponsiveContainer>
                    <BarChart data={retoursTopRessources} layout="vertical" margin={{ top: 8, right: 16, bottom: 0, left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="designation" tick={{ fontSize: 11, fill: '#475569', fontWeight: 600 }} width={120} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="total" name="Retours" fill="#db2777" radius={[0, 4, 4, 0]} barSize={16} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
          </SectionShell>
        </div>
      )}

      {/* ══════════════════════ INVENTAIRE & INSTANCES ═══════════════════════ */}
      {mainTab === 'inventaire' && (
        <div style={contentGrid}>
          {/* ── Hero KPIs (gradient cards) ────────────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0,1fr))', gap: 14 }}>
            <GlowKpiCard
              label="Total Instances"
              value={inventaireKpis.totalInstances ?? inventaireKpis.total_instances ?? 0}
              icon={Boxes}
              gradient="linear-gradient(135deg, #059669 0%, #10b981 50%, #34d399 100%)"
            />
            <GlowKpiCard
              label="Valeur Totale"
              value={inventaireKpis.valeurTotalParc ?? inventaireKpis.valeur_totale_parc ?? 0}
              icon={ShoppingBag}
              gradient="linear-gradient(135deg, #0284c7 0%, #0ea5e9 50%, #38bdf8 100%)"
              suffix=" DH"
            />
            <GlowKpiCard
              label="Taux d'utilisation global"
              value={inventaireKpis.tauxUtilisationGlobal ?? inventaireKpis.taux_utilisation_global ?? 0}
              icon={Target}
              gradient="linear-gradient(135deg, #4f46e5 0%, #6366f1 50%, #818cf8 100%)"
              suffix="%"
            />
            <GlowKpiCard
              label="En maintenance"
              value={inventaireKpis.enMaintenance ?? inventaireKpis.en_maintenance ?? 0}
              icon={Wrench}
              gradient="linear-gradient(135deg, #d97706 0%, #f59e0b 50%, #fbbf24 100%)"
            />
            <GlowKpiCard
              label="Au débarras"
              value={inventaireKpis.auDebarras ?? inventaireKpis.au_debarras ?? 0}
              icon={XCircle}
              gradient="linear-gradient(135deg, #dc2626 0%, #ef4444 50%, #f87171 100%)"
            />
          </div>

          {/* ── First Row Charts ─────────────────────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))', gap: 16 }}>
            <SectionShell title="Distribution par statut">
              {distributionStatut.length === 0 ? (
                <div style={emptyChartStyle}>Aucune donnée.</div>
              ) : (
                <div style={{ width: '100%', height: 300 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={distributionStatut}
                        dataKey="count"
                        nameKey="label"
                        cx="50%"
                        cy="45%"
                        outerRadius={85}
                        innerRadius={45}
                        paddingAngle={4}
                        cornerRadius={4}
                      >
                        {distributionStatut.map((entry) => (
                          <Cell key={entry.statut} fill={INVENTAIRE_STATUS_COLORS[entry.statut] || '#94a3b8'} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionShell>

            <SectionShell title="Distribution par état">
              {distributionEtat.length === 0 ? (
                <div style={emptyChartStyle}>Aucune donnée.</div>
              ) : (
                <div style={{ width: '100%', height: 300 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={distributionEtat}
                        dataKey="count"
                        nameKey="label"
                        cx="50%"
                        cy="45%"
                        outerRadius={85}
                        innerRadius={45}
                        paddingAngle={4}
                        cornerRadius={4}
                      >
                        {distributionEtat.map((entry) => (
                          <Cell key={entry.etat} fill={INVENTAIRE_ETAT_COLORS[entry.etat] || '#94a3b8'} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionShell>
          </div>

          {/* ── Second Row Charts ────────────────────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))', gap: 16 }}>
            <SectionShell title="Valeur du parc par catégorie (Treemap)">
              {valeurParCategorie.length === 0 ? (
                <div style={emptyChartStyle}>Aucune donnée.</div>
              ) : (
                <div style={{ width: '100%', height: 300 }}>
                  <ResponsiveContainer>
                    <Treemap
                      data={valeurParCategorie}
                      dataKey="value"
                      nameKey="name"
                      aspectRatio={4 / 3}
                      stroke="#fff"
                      fill="#059669"
                      style={{ fontSize: 12, fontWeight: 600 }}
                    >
                      <Tooltip content={<TreemapTooltip />} />
                    </Treemap>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionShell>

            <SectionShell title="Âge du parc (ancienneté)">
              {ageParc.length === 0 ? (
                <div style={emptyChartStyle}>Aucune donnée.</div>
              ) : (
                <div style={{ width: '100%', height: 300 }}>
                  <ResponsiveContainer>
                    <BarChart data={ageParc} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="count" name="Nombre d'instances" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionShell>
          </div>

          {/* ── Third Row Charts ─────────────────────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))', gap: 16 }}>
            <SectionShell title="Taux d'utilisation par type de ressource (%)">
              {tauxUtilisationRessource.length === 0 ? (
                <div style={emptyChartStyle}>Aucune donnée.</div>
              ) : (
                <div style={{ width: '100%', height: 300 }}>
                  <ResponsiveContainer>
                    <BarChart
                      layout="vertical"
                      data={tauxUtilisationRessource}
                      margin={{ top: 8, right: 16, bottom: 0, left: 10 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                      <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <YAxis dataKey="designation" type="category" tick={{ fontSize: 10, fill: '#475569', fontWeight: 600 }} axisLine={false} tickLine={false} width={120} />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="percentage" name="Taux d'utilisation (%)" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={16} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionShell>

            <SectionShell title="Affectation par service et statut">
              {affectationParService.length === 0 ? (
                <div style={emptyChartStyle}>Aucune donnée.</div>
              ) : (
                <div style={{ width: '100%', height: 300 }}>
                  <ResponsiveContainer>
                    <BarChart data={affectationParService} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis dataKey="service" tick={{ fontSize: 10, fill: '#475569' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="enStock" name="En stock" stackId="a" fill="#3b82f6" />
                      <Bar dataKey="enService" name="En service" stackId="a" fill="#10b981" />
                      <Bar dataKey="enMaintenance" name="En maintenance" stackId="a" fill="#f59e0b" />
                      <Bar dataKey="debarras" name="Au débarras" stackId="a" fill="#6b7280" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionShell>
          </div>
        </div>
      )}

      {/* ══════════════════════ ÉTAT DU STOCK ══════════════════════════════ */}
      {mainTab === 'stock' && (
        <div style={contentGrid}>
          {/* Sub-tabs */}
          <div style={subTabsRowStyle}>
            {STOCK_SUBTABS.map((st) => {
              const active = st.key === stockSubTab;
              return (
                <button key={st.key} type="button"
                  onClick={() => setStockSubTab(st.key)}
                  style={{
                    ...subTabBtnStyle,
                    ...(active ? {
                      background: 'linear-gradient(135deg, #0C447C 0%, #1e40af 100%)',
                      color: '#fff',
                      borderColor: '#0C447C',
                      boxShadow: '0 2px 8px rgba(12, 68, 124, 0.25)',
                    } : {}),
                    transition: 'all 0.2s ease',
                  }}>
                  {st.label}
                </button>
              );
            })}
          </div>

          {/* ── Instantané ──────────────────────────────────────────────── */}
          {stockSubTab === 'instantane' && (
            <div style={contentGrid}>
              {/* Hero KPIs (gradient cards) */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 14 }}>
                <GlowKpiCard
                  label="Consommables suivis"
                  value={consommables.length}
                  icon={Boxes}
                  gradient="linear-gradient(135deg, #0C447C 0%, #1e40af 50%, #3b82f6 100%)"
                  unit="références"
                />
                <GlowKpiCard
                  label="Biens inventaire"
                  value={bienInventaire.length}
                  icon={Box}
                  gradient="linear-gradient(135deg, #7c3aed 0%, #8b5cf6 50%, #a78bfa 100%)"
                  unit="références"
                />
                <GlowKpiCard
                  label="Alertes consommables"
                  value={consAlertCount}
                  icon={AlertTriangle}
                  gradient="linear-gradient(135deg, #b91c1c 0%, #dc2626 50%, #f87171 100%)"
                  unit="alertes actives"
                />
              </div>

              {/* Tables */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                {/* Consommables */}
                <SectionShell title="Consommables">
                  <TableShell
                    empty="Aucun consommable."
                    columns={[
                      { key: 'designation', label: 'Désignation' },
                      { key: 'qty',   label: 'Qté dispo', width: 90 },
                      { key: 'seuil', label: 'Seuil',     width: 80 },
                      { key: 'alerte', label: 'Alerte',   width: 90 },
                    ]}
                    rows={consommables.map((row) => {
                      const qty   = pick(row.quantiteDisponible, row.quantite_disponible);
                      const seuil = row.seuilAlerte ?? row.seuil_alerte ?? null;
                      const isAlert = seuil !== null && qty <= seuil;
                      return {
                        _rowStyle: { ...bodyRowStyle, background: isAlert ? '#fff5f5' : undefined },
                        designation: row.designation,
                        qty:    <span style={{ fontWeight: isAlert ? 700 : undefined, color: isAlert ? '#b91c1c' : undefined }}>{fmt(qty)}</span>,
                        seuil:  seuil !== null ? fmt(seuil) : <span style={{ color: '#94a3b8' }}>—</span>,
                        alerte: <AlertBadge isAlert={isAlert} />,
                      };
                    })}
                  />
                </SectionShell>

                {/* Biens inventaire */}
                <SectionShell title="Biens Inventaire">
                  <TableShell
                    empty="Aucun bien inventaire."
                    columns={[
                      { key: 'designation', label: 'Désignation' },
                      { key: 'total',  label: 'Total',       width: 70 },
                      { key: 'stock',  label: 'En stock',    width: 80 },
                      { key: 'serv',   label: 'En service',  width: 90 },
                      { key: 'maint',  label: 'En maint.',   width: 90 },
                    ]}
                    rows={bienInventaire.map((row) => ({
                      designation: row.designation,
                      total: fmt(pick(row.totalInstances, row.total_instances)),
                      stock: <span style={{ color: '#16a34a', fontWeight: 600 }}>{fmt(pick(row.enStock, row.en_stock))}</span>,
                      serv:  fmt(pick(row.enService, row.en_service)),
                      maint: fmt(pick(row.enMaintenance, row.en_maintenance)),
                    }))}
                  />
                </SectionShell>
              </div>
            </div>
          )}

          {/* ── Périodique ──────────────────────────────────────────────── */}
          {stockSubTab === 'periodique' && (
            <div style={contentGrid}>
              <SectionShell title="Paramètres">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' }}>
                  <FieldLabel label="Ressource" >
                    <select style={{ ...inputStyle, minWidth: 220 }}
                      value={periodicForm.id_ressource}
                      onChange={(e) => { setPeriodicForm((p) => ({ ...p, id_ressource: e.target.value })); setPeriodicSubmitted(false); }}>
                      <option value="">Sélectionner une ressource…</option>
                      {ressources.map((r) => {
                        const id  = r.idRessource ?? r.id_ressource;
                        return <option key={id} value={id}>{r.designation}</option>;
                      })}
                    </select>
                  </FieldLabel>
                  <FieldLabel label="Date début">
                    <input type="date" style={inputStyle} value={periodicForm.date_debut}
                      onChange={(e) => setPeriodicForm((p) => ({ ...p, date_debut: e.target.value }))} />
                  </FieldLabel>
                  <FieldLabel label="Date fin">
                    <input type="date" style={inputStyle} value={periodicForm.date_fin}
                      onChange={(e) => setPeriodicForm((p) => ({ ...p, date_fin: e.target.value }))} />
                  </FieldLabel>
                  <FieldLabel label="Unité">
                    <select style={inputStyle} value={periodicForm.unite}
                      onChange={(e) => setPeriodicForm((p) => ({ ...p, unite: e.target.value }))}>
                      <option value="jour">Jour</option>
                      <option value="mois">Mois</option>
                      <option value="annee">Année</option>
                    </select>
                  </FieldLabel>
                  <button type="button" style={primaryBtnStyle}
                    disabled={!periodicForm.id_ressource}
                    onClick={() => setPeriodicSubmitted(true)}>
                    Afficher
                  </button>
                </div>
              </SectionShell>

              <SectionShell title="Évolution du stock">
                {periodicChartData.length === 0
                  ? <div style={emptyChartStyle}>Sélectionnez une ressource et cliquez sur Afficher.</div>
                  : (
                    <div style={{ width: '100%', height: 300 }}>
                      <ResponsiveContainer>
                        <AreaChart data={periodicChartData} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
                          <defs>
                            <linearGradient id="gEntrees" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%"  stopColor="#16a34a" stopOpacity={0.15} />
                              <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="gSorties" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%"  stopColor="#ef4444" stopOpacity={0.15} />
                              <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis dataKey="periode" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                          <Tooltip content={<ChartTooltip />} />
                          <Legend wrapperStyle={{ fontSize: 12 }} />
                          <Area type="monotone" dataKey="entrees" name="Entrées" stroke="#16a34a" strokeWidth={2} fill="url(#gEntrees)" />
                          <Area type="monotone" dataKey="sorties" name="Sorties" stroke="#ef4444" strokeWidth={2} fill="url(#gSorties)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
              </SectionShell>

              {periodicChartData.length > 0 && (
                <SectionShell title="Tableau récapitulatif">
                  <TableShell
                    columns={[
                      { key: 'periode', label: 'Période' },
                      { key: 'entrees', label: 'Entrées' },
                      { key: 'sorties', label: 'Sorties' },
                      { key: 'solde',   label: 'Solde net' },
                    ]}
                    rows={periodicChartData.map((row) => {
                      const solde = row.entrees - row.sorties;
                      return {
                        periode: row.periode,
                        entrees: <span style={{ color: '#16a34a', fontWeight: 600 }}>{fmt(row.entrees)}</span>,
                        sorties: <span style={{ color: '#ef4444', fontWeight: 600 }}>{fmt(row.sorties)}</span>,
                        solde:   <span style={{ color: solde >= 0 ? '#16a34a' : '#ef4444', fontWeight: 700 }}>{solde >= 0 ? '+' : ''}{fmt(solde)}</span>,
                      };
                    })}
                  />
                </SectionShell>
              )}
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════ BILAN ANNUEL ═══════════════════════════════ */}
      {mainTab === 'bilan' && (
        <div style={contentGrid}>
          {/* Controls Bar */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 20px',
            background: 'rgba(255, 255, 255, 0.75)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(255, 255, 255, 0.7)',
            borderRadius: 20,
            boxShadow: '0 8px 32px rgba(15, 23, 42, 0.03)',
            gap: 16,
            flexWrap: 'wrap',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, borderRadius: 10, background: '#f5f3ff', color: '#7c3aed' }}>
                <Calendar size={18} />
              </div>
              <div>
                <h3 style={{ fontSize: 13, fontWeight: 700, color: '#1f2937', margin: 0, fontFamily: "'Bricolage Grotesque', sans-serif" }}>Bilan de l'exercice</h3>
                <p style={{ fontSize: 11, color: 'rgba(0,0,0,0.4)', margin: 0 }}>Visualisez l'état global pour l'année sélectionnée</p>
              </div>
            </div>
            <div style={{ marginLeft: 'auto' }}>
              <FieldLabel label="">
                <input type="number" style={{ ...inputStyle, width: 110, textAlign: 'center', fontWeight: 700, fontSize: 14, borderColor: 'rgba(124, 58, 237, 0.2)' }}
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value || currentYear))} />
              </FieldLabel>
            </div>
          </div>

          {/* KPI row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
            <KpiCard label="Total acquisitions" value={bilanSummary.totalAcquisitions} icon={ArrowDownToLine} accent="#7c3aed" soft="#f5f3ff" unit="unités" />
            <KpiCard label="Total sorties"       value={bilanSummary.totalSorties}      icon={ArrowUpFromLine} accent="#0C447C" soft="#E6F1FB" unit="unités" />
            <KpiCard label="Donations"           value={bilanSummary.totalDonations}   icon={Gift}           accent="#16a34a" soft="#f0fdf4" unit="lots" />
            <KpiCard label="Rebuts"              value={bilanSummary.rebuts}            icon={AlertTriangle}  accent="#b91c1c" soft="#fef2f2" unit="articles" />
          </div>

          {/* Charts */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
            <SectionShell title={`Acquisitions par mois — ${selectedYear}`}>
              {bilanMonthlyData.length === 0
                ? <div style={emptyChartStyle}>Aucune donnée pour cette année.</div>
                : (
                  <div style={{ width: '100%', height: 280 }}>
                    <ResponsiveContainer>
                      <AreaChart data={bilanMonthlyData} margin={{ top: 4, right: 6, left: -24, bottom: 0 }}>
                        <defs>
                          <linearGradient id="bilanAcquisitionsGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.25} />
                            <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid vertical={false} stroke="rgba(15,23,42,0.05)" />
                        <XAxis dataKey="mois" tick={{ fontSize: 10, fill: 'rgba(15,23,42,0.35)', fontFamily: 'DM Sans' }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'rgba(15,23,42,0.35)', fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
                        <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'rgba(124, 58, 237, 0.1)', strokeWidth: 1 }} />
                        <Area type="monotone" dataKey="total" name="Volume acquisitions" stroke="#7c3aed" strokeWidth={2.5} fill="url(#bilanAcquisitionsGrad)" dot={{ r: 3, strokeWidth: 1, fill: '#7c3aed' }} activeDot={{ r: 5, strokeWidth: 0, fill: '#7c3aed' }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
            </SectionShell>

            <SectionShell title="Consommation par entité">
              {entitePieData.every((d) => d.value === 0)
                ? <div style={emptyChartStyle}>Aucune consommation enregistrée.</div>
                : (
                  <div>
                    <div style={{ position: 'relative', height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={entitePieData} dataKey="value" nameKey="name"
                            cx="50%" cy="50%" innerRadius={55} outerRadius={75}
                            paddingAngle={4} startAngle={90} endAngle={-270}>
                            {entitePieData.map((entry, i) => (
                              <Cell key={entry.name} fill={PIE_COLORS[i % PIE_COLORS.length]} style={{ outline: 'none' }} />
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
                          {fmt(entitePieData.reduce((acc, curr) => acc + curr.value, 0))}
                        </span>
                        <span style={{ fontSize: 9, color: 'rgba(0,0,0,0.4)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em', marginTop: 2 }}>
                          Unités
                        </span>
                      </div>
                    </div>

                    <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {entitePieData.map((entry, i) => (
                        <div key={entry.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 3, backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                            <span style={{ color: 'rgba(0,0,0,0.6)', fontWeight: 500 }}>{entry.name}</span>
                          </div>
                          <span style={{ fontFamily: 'JetBrains Mono', fontWeight: 700, color: '#111827' }}>
                            {fmt(entry.value)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </SectionShell>
          </div>

          {/* Marchés */}
          <SectionShell title="Suivi des Marchés de l'Exercice">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
              {[
                { label: 'Réceptionnés & stockés', value: pick(bilanMarches.receptionnes, null, 0), accent: '#16a34a', soft: '#ecfdf5', icon: CheckCircle2 },
                { label: 'Non conformes',           value: pick(bilanMarches.nonConformes, bilanMarches.non_conformes, 0), accent: '#b91c1c', soft: '#fef2f2', icon: AlertTriangle },
                { label: 'En attente livraison',    value: pick(bilanMarches.enAttente, bilanMarches.en_attente, 0), accent: '#f59e0b', soft: '#fffbeb', icon: Clock },
              ].map(({ label, value, accent, soft, icon: Icon }) => (
                <div key={label}
                  style={{
                    border: '1px solid rgba(255,255,255,0.7)',
                    borderRadius: 18,
                    padding: '16px 18px',
                    background: `linear-gradient(135deg, ${soft} 0%, #ffffff 100%)`,
                    boxShadow: '0 4px 20px rgba(0,0,0,0.01)',
                    transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-2px)';
                    e.currentTarget.style.boxShadow = `0 10px 24px -5px ${accent}20`;
                    e.currentTarget.style.borderColor = `${accent}30`;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 4px 20px rgba(0,0,0,0.01)';
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.7)';
                  }}
                >
                  <div style={{
                    width: 40, height: 40, borderRadius: 10,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: `linear-gradient(135deg, ${accent}15 0%, ${accent}08 100%)`,
                    color: accent,
                    flexShrink: 0,
                  }}>
                    <Icon size={18} strokeWidth={2.2} />
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600, letterSpacing: '0.01em', marginBottom: 2 }}>{label}</div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: accent, fontFamily: "'Bricolage Grotesque', sans-serif", lineHeight: 1 }}>{fmt(value)}</div>
                  </div>
                </div>
              ))}
            </div>
          </SectionShell>

          {/* Consommation par entité table */}
          <SectionShell title="Détail de la consommation par entité / service">
            <TableShell
              empty="Aucune donnée de consommation."
              columns={[
                { key: 'entite',   label: 'Entité / Service' },
                { key: 'demande',  label: 'Qté demandée', width: 130 },
                { key: 'accorde',  label: 'Qté accordée', width: 130 },
                { key: 'taux',     label: 'Taux service', width: 160 },
              ]}
              rows={(bilanData?.consommationParEntite ?? bilanData?.consommation_par_entite ?? []).map((row) => {
                const dem = Number(row.totalDemande ?? row.total_demande ?? 0);
                const acc = Number(row.totalAccorde ?? row.total_accorde ?? 0);
                const taux = dem > 0 ? Math.round((acc / dem) * 100) : 0;
                const color = taux >= 80 ? '#16a34a' : taux >= 50 ? '#f59e0b' : '#b91c1c';
                return {
                  entite:  <span style={{ fontWeight: 600, color: '#1e293b' }}>{row.nomService ?? row.nom_service ?? '—'}</span>,
                  demande: fmt(dem),
                  accorde: <span style={{ fontWeight: 700, color: '#7c3aed' }}>{fmt(acc)}</span>,
                  taux:    (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{ width: 80 }}>
                        <ProgressBar value={acc} max={dem} color={color} height={6} />
                      </div>
                      <span style={{ color: color, fontWeight: 700, minWidth: 36, textAlign: 'right' }}>
                        {taux}%
                      </span>
                    </div>
                  ),
                };
              })}
            />
          </SectionShell>
        </div>
      )}

      {/* ══════════════════════ STATISTIQUES ACHATS ════════════════════════ */}
      {mainTab === 'achats' && (
        <div style={contentGrid}>
          {/* Filter bar */}
          <SectionShell title="Filtres de recherche">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'flex-end' }}>
              <FieldLabel label="Date début">
                <input type="date" style={inputStyle} value={achatsFilters.date_debut}
                  onFocus={(e) => { e.currentTarget.style.borderColor = '#0d9488'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(13, 148, 136, 0.08)'; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = 'rgba(0,0,0,0.08)'; e.currentTarget.style.boxShadow = '0 2px 6px rgba(0,0,0,0.01)'; }}
                  onChange={(e) => setAchatsFilters((p) => ({ ...p, date_debut: e.target.value }))} />
              </FieldLabel>
              <FieldLabel label="Date fin">
                <input type="date" style={inputStyle} value={achatsFilters.date_fin}
                  onFocus={(e) => { e.currentTarget.style.borderColor = '#0d9488'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(13, 148, 136, 0.08)'; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = 'rgba(0,0,0,0.08)'; e.currentTarget.style.boxShadow = '0 2px 6px rgba(0,0,0,0.01)'; }}
                  onChange={(e) => setAchatsFilters((p) => ({ ...p, date_fin: e.target.value }))} />
              </FieldLabel>
              <FieldLabel label="Type acquisition">
                <select style={inputStyle} value={achatsFilters.type_acquisition}
                  onFocus={(e) => { e.currentTarget.style.borderColor = '#0d9488'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(13, 148, 136, 0.08)'; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = 'rgba(0,0,0,0.08)'; e.currentTarget.style.boxShadow = '0 2px 6px rgba(0,0,0,0.01)'; }}
                  onChange={(e) => setAchatsFilters((p) => ({ ...p, type_acquisition: e.target.value }))}>
                  <option value="">Tous</option>
                  <option value="marche">Marché</option>
                  <option value="bon_commande">Bon de commande</option>
                  <option value="donation">Donation</option>
                </select>
              </FieldLabel>
              <FieldLabel label="Entité">
                <select style={inputStyle} value={achatsFilters.entite}
                  onFocus={(e) => { e.currentTarget.style.borderColor = '#0d9488'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(13, 148, 136, 0.08)'; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = 'rgba(0,0,0,0.08)'; e.currentTarget.style.boxShadow = '0 2px 6px rgba(0,0,0,0.01)'; }}
                  onChange={(e) => setAchatsFilters((p) => ({ ...p, entite: e.target.value }))}>
                  <option value="">Toutes</option>
                  <option value="chu">Médecine</option>
                  <option value="pharmacie">Pharmacie</option>
                  <option value="dentaire">Dentaire</option>
                  <option value="administratif">Admin</option>
                  <option value="labo">Labos</option>
                </select>
              </FieldLabel>
              {(achatsFilters.date_debut || achatsFilters.date_fin || achatsFilters.type_acquisition || achatsFilters.entite) && (
                <button type="button"
                  style={{ ...primaryBtnStyle, background: '#f1f5f9', color: '#334155', border: '1px solid #dbe4ee' }}
                  onClick={() => setAchatsFilters({ date_debut: '', date_fin: '', type_acquisition: '', entite: '' })}>
                  Réinitialiser
                </button>
              )}
            </div>
          </SectionShell>

          {/* Volume chart */}
          <SectionShell title="Volume d'achats par mois">
            {achatsBarData.length === 0
              ? <div style={emptyChartStyle}>Aucun mouvement pour cette période.</div>
              : (
                <div style={{ width: '100%', height: 300 }}>
                  <ResponsiveContainer>
                    <AreaChart data={achatsBarData} margin={{ top: 4, right: 6, left: -24, bottom: 0 }}>
                      <defs>
                        <linearGradient id="achatsVolumeGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0d9488" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid vertical={false} stroke="rgba(15,23,42,0.05)" />
                      <XAxis dataKey="mois" tick={{ fontSize: 10, fill: 'rgba(15,23,42,0.35)', fontFamily: 'DM Sans' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'rgba(15,23,42,0.35)', fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'rgba(13, 148, 136, 0.1)', strokeWidth: 1 }} />
                      <Area type="monotone" dataKey="total" name="Volume d'achats" stroke="#0d9488" strokeWidth={2.5} fill="url(#achatsVolumeGrad)" dot={{ r: 3, strokeWidth: 1, fill: '#0d9488' }} activeDot={{ r: 5, strokeWidth: 0, fill: '#0d9488' }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
          </SectionShell>

          {/* Top tables */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
            <SectionShell title="Top 10 — Articles les plus commandés">
              <TableShell
                empty="Aucun article pour les filtres sélectionnés."
                columns={[
                  { key: 'rang',        label: '#',       width: 36 },
                  { key: 'designation', label: 'Article' },
                  { key: 'volume',      label: 'Volume',  width: 90 },
                ]}
                rows={topData.topArticles.map((row, i) => ({
                  rang:        <span style={{ color: '#94a3b8', fontSize: 12, fontWeight: 700 }}>{i + 1}</span>,
                  designation: <span style={{ fontWeight: 600, color: '#1e293b' }}>{row.designation}</span>,
                  volume:      <span style={{ fontWeight: 800, color: '#0d9488', fontFamily: 'JetBrains Mono' }}>{fmt(row.volume)}</span>,
                }))}
              />
            </SectionShell>

            <SectionShell title="Top 5 — Fournisseurs par volume">
              <TableShell
                empty="Aucun fournisseur pour les filtres sélectionnés."
                columns={[
                  { key: 'rang',        label: '#',         width: 36 },
                  { key: 'fournisseur', label: 'Fournisseur' },
                  { key: 'volume',      label: 'Volume',    width: 90 },
                ]}
                rows={topData.topFournisseurs.map((row, i) => ({
                  rang:        <span style={{ color: '#94a3b8', fontSize: 12, fontWeight: 700 }}>{i + 1}</span>,
                  fournisseur: <span style={{ fontWeight: 600, color: '#1e293b' }}>{row.fournisseur}</span>,
                  volume:      <span style={{ fontWeight: 800, color: '#0d9488', fontFamily: 'JetBrains Mono' }}>{fmt(row.volume)}</span>,
                }))}
              />
            </SectionShell>
          </div>
        </div>
      )}
    </div>
  );
}

// ── styles ────────────────────────────────────────────────────────────────────
const pageStyle     = { display: 'grid', gap: 18 };
const contentGrid   = { display: 'grid', gap: 16 };

const tabsRowStyle    = { display: 'flex', gap: 8, flexWrap: 'wrap' };
const tabBtnStyle     = {
  display: 'inline-flex', alignItems: 'center', gap: 7,
  padding: '10px 18px', borderRadius: 16,
  border: '1px solid rgba(0,0,0,0.06)', background: '#fff',
  color: '#475569', cursor: 'pointer', fontWeight: 600, fontSize: 13,
  transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
  boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
};

const subTabsRowStyle = { display: 'flex', gap: 8 };
const subTabBtnStyle  = {
  padding: '6px 12px', borderRadius: 8,
  border: '1px solid #dbe4ee', background: '#fff',
  color: '#475569', cursor: 'pointer', fontWeight: 600, fontSize: 12,
};

const primaryBtnStyle = {
  padding: '8px 16px', borderRadius: 10, border: 'none',
  background: 'linear-gradient(135deg, #0f172a, #1e293b)',
  color: '#fff', cursor: 'pointer',
  fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap',
  transition: 'transform 0.15s ease',
};

const inputStyle = {
  border: '1px solid rgba(0,0,0,0.08)', borderRadius: 12,
  padding: '8px 12px', fontSize: 13, background: '#fff', outline: 'none',
  color: '#0f172a',
  transition: 'all 0.2s ease',
  boxShadow: '0 2px 6px rgba(0,0,0,0.01)',
};

const tableStyle   = { width: '100%', borderCollapse: 'collapse' };
const headRowStyle = { background: 'linear-gradient(135deg, #f8fafc, #f1f5f9)', textAlign: 'left' };
const bodyRowStyle = { borderTop: '1px solid #f1f5f9', transition: 'background 0.15s ease' };
const thStyle      = { padding: '10px 14px', fontSize: 11, color: '#475569', fontWeight: 700, borderBottom: '1px solid #e5e7eb', textTransform: 'uppercase', letterSpacing: '0.04em' };
const tdStyle      = { padding: '10px 14px', fontSize: 13, color: '#0f172a' };
const emptyCellStyle = { padding: 20, textAlign: 'center', color: '#94a3b8', fontSize: 13 };
const emptyChartStyle = { display: 'flex', alignItems: 'center', justifyContent: 'center', height: 140, color: '#94a3b8', fontSize: 13 };

const pillBase = { borderRadius: 999, padding: '2px 9px', fontSize: 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center' };

