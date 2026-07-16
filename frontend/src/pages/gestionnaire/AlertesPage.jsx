import { useMemo, useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow, isToday, isYesterday, isThisWeek, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import Pagination from '../../components/ui/Pagination';
import {
  AlertTriangle, Bell, CheckCheck, CheckCircle, CheckCircle2,
  Info, AlertCircle, XCircle, Package, Clock,
} from 'lucide-react';
import { acquitterAlerte, getAlertes } from '../../api/alerts';
import { getStockAlertes } from '../../api/resources';
import {
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '../../api/notifications';

// ── Level → color map (Tailwind) ───────────────────────────────────────────
const LEVEL_COLORS = {
  info:      { bg: 'bg-blue-50',   border: 'border-blue-300',   text: 'text-blue-900',   dot: 'bg-blue-500',   icon: 'text-blue-500'   },
  success:   { bg: 'bg-green-50',  border: 'border-green-300',  text: 'text-green-900',  dot: 'bg-green-500',  icon: 'text-green-600'  },
  warning:   { bg: 'bg-yellow-50', border: 'border-yellow-400', text: 'text-yellow-900', dot: 'bg-yellow-500', icon: 'text-yellow-600' },
  danger:    { bg: 'bg-red-50',    border: 'border-red-300',    text: 'text-red-900',    dot: 'bg-red-500',    icon: 'text-red-500'    },
  critique:  { bg: 'bg-red-50',    border: 'border-red-300',    text: 'text-red-900',    dot: 'bg-red-500',    icon: 'text-red-500'    },
  stock_bas: { bg: 'bg-purple-50', border: 'border-purple-300', text: 'text-purple-900', dot: 'bg-purple-500', icon: 'text-purple-500' },
};
const DEFAULT_LEVEL = { bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-800', dot: 'bg-gray-400', icon: 'text-gray-400' };

const LEVEL_ICONS = {
  info:      <Info size={15} />,
  success:   <CheckCircle2 size={15} />,
  warning:   <AlertCircle size={15} />,
  danger:    <XCircle size={15} />,
  critique:  <AlertTriangle size={15} />,
  stock_bas: <Package size={15} />,
};

function getLevelKey(raw) {
  const k = String(raw ?? 'info').toLowerCase();
  if (k === 'error') return 'critique';
  return k;
}

// ── Period grouping ────────────────────────────────────────────────────────
function groupByPeriod(items, getDate) {
  const today = [], yesterday = [], thisWeek = [], older = [];
  items.forEach((item) => {
    try {
      const d = parseISO(getDate(item) ?? new Date().toISOString());
      if (isToday(d)) today.push(item);
      else if (isYesterday(d)) yesterday.push(item);
      else if (isThisWeek(d)) thisWeek.push(item);
      else older.push(item);
    } catch {
      older.push(item);
    }
  });
  return [
    { label: "Aujourd'hui", items: today },
    { label: 'Hier', items: yesterday },
    { label: 'Cette semaine', items: thisWeek },
    { label: 'Plus ancien', items: older },
  ].filter((g) => g.items.length > 0);
}

// ── Helpers ────────────────────────────────────────────────────────────────
function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}
function getDaysRemaining(row) {
  if (typeof row.jours_restants === 'number') return row.jours_restants;
  if (typeof row.joursRestants === 'number') return row.joursRestants;
  return null;
}
function getAlerteId(row) { return row.id_alerte ?? row.idAlerte; }
function getNiveau(row)   { return row.niveau_alerte ?? row.niveauAlerte ?? '—'; }

function resolveNotifLink(lien, userRole) {
  if (!lien) return null;
  const matchReturn = lien.match(/^\/gestionnaire\/retours\/(\d+)\/?$/);
  if (matchReturn) return `/gestionnaire/retours?id=${matchReturn[1]}`;
  if (userRole === 'chef_service') {
    return lien
      .replace(/^\/gestionnaire\/decharges\//, '/chef/decharges/')
      .replace(/^\/gestionnaire\/demandes\//, '/chef/demandes/');
  }
  return lien;
}

// ── Shared sub-components ─────────────────────────────────────────────────
function TabBtn({ active, onClick, children, badge }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
        active
          ? 'bg-blue-100 text-blue-700'
          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
      }`}
    >
      {children}
      {badge != null && badge > 0 && (
        <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full leading-none ${
          active ? 'bg-blue-600 text-white' : 'bg-red-500 text-white'
        }`}>
          {badge}
        </span>
      )}
    </button>
  );
}

function NiveauBadge({ niveau }) {
  const c = LEVEL_COLORS[getLevelKey(niveau)] ?? DEFAULT_LEVEL;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${c.bg} ${c.text} ${c.border}`}>
      {niveau}
    </span>
  );
}

function SkeletonRows({ n = 4 }) {
  return (
    <div className="space-y-2 py-2">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />
      ))}
    </div>
  );
}

const NOTIF_PER_PAGE = 10;

// ── Notifications tab ──────────────────────────────────────────────────────
function NotificationsTab() {
  const queryClient = useQueryClient();
  const navigate    = useNavigate();
  const { user }    = useAuthStore();
  const userRole    = user?.id_role?.nom_role ?? user?.role ?? '';
  const [filter, setFilter]           = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => { setCurrentPage(1); }, [filter]);

  const { data: raw = [], isLoading } = useQuery({
    queryKey: ['notifications', 'alertes-tab'],
    queryFn: () => getNotifications(1, 200),
    staleTime: 0,
    select: (res) => {
      const d = res.data;
      return Array.isArray(d) ? d : Array.isArray(d?.results) ? d.results : [];
    },
  });

  const markReadM = useMutation({
    mutationFn: markNotificationAsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });
  const markAllM = useMutation({
    mutationFn: markAllNotificationsAsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const unreadCount = useMemo(() => raw.filter((n) => !(n.lu ?? n.isRead ?? n.is_read)).length, [raw]);
  const filtered    = useMemo(() => filter === 'unread' ? raw.filter((n) => !(n.lu ?? n.isRead ?? n.is_read)) : raw, [raw, filter]);
  const totalPages  = Math.ceil(filtered.length / NOTIF_PER_PAGE);
  const paginated   = useMemo(() => filtered.slice((currentPage - 1) * NOTIF_PER_PAGE, currentPage * NOTIF_PER_PAGE), [filtered, currentPage]);
  const groups      = groupByPeriod(paginated, (n) => n.createdAt ?? n.created_at ?? n.dateCreation ?? n.date_creation);

  const handleNotifClick = async (notif) => {
    const id = notif.id ?? notif.idNotification ?? notif.id_notification;
    if (!(notif.lu ?? notif.isRead ?? notif.is_read)) {
      await markReadM.mutateAsync(id).catch(() => {});
    }
    const link = resolveNotifLink(notif.lien, userRole);
    if (link) navigate(link);
  };

  return (
    <div>
      {/* Sub-toolbar */}
      <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              filter === 'all' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
            }`}
          >
            Toutes ({raw.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              filter === 'unread' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
            }`}
          >
            Non lues ({unreadCount})
          </button>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => markAllM.mutate()}
            disabled={markAllM.isPending}
            className="flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-800 disabled:opacity-40 transition-colors"
          >
            <CheckCheck size={13} /> Tout marquer comme lu
          </button>
        )}
      </div>

      {isLoading ? (
        <SkeletonRows />
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Bell size={32} className="mx-auto mb-3 opacity-20" />
          <p className="text-sm">{filter === 'unread' ? 'Aucune notification non lue' : 'Aucune notification'}</p>
        </div>
      ) : (
        <>
          <div className="space-y-6">
            {groups.map((group) => (
              <div key={group.label}>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 px-1">
                  {group.label}
                </h3>
                <div className="space-y-2">
                  {group.items.map((notif, idx) => {
                    const id      = notif.id ?? notif.idNotification ?? notif.id_notification;
                    const lu      = notif.lu ?? notif.isRead ?? notif.is_read ?? false;
                    const message = notif.message ?? notif.contenu ?? '';
                    const date    = notif.createdAt ?? notif.created_at ?? notif.dateCreation ?? notif.date_creation;
                    const key     = getLevelKey(notif.niveau ?? notif.type);
                    const c       = LEVEL_COLORS[key] ?? DEFAULT_LEVEL;
                    const Icon    = LEVEL_ICONS[key] ?? <Bell size={15} />;
                    const hasLink = !!notif.lien;
                    let relTime = '';
                    try { relTime = date ? formatDistanceToNow(parseISO(date), { locale: fr, addSuffix: true }) : ''; } catch {}

                    return (
                      <div
                        key={id ?? idx}
                        onClick={() => handleNotifClick(notif)}
                        className={`p-4 border-l-4 rounded-lg transition-all ${c.bg} ${c.border} ${
                          !lu ? 'ring-1 ring-blue-200' : 'opacity-75'
                        } ${hasLink ? 'cursor-pointer hover:shadow-sm' : ''}`}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`mt-0.5 flex-shrink-0 ${c.icon}`}>{Icon}</div>
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm leading-snug ${c.text} ${!lu ? 'font-semibold' : 'font-normal'}`}>
                              {message}
                            </p>
                            <div className="flex items-center gap-3 mt-1">
                              <span className="text-xs text-gray-400">{relTime}</span>
                              {hasLink && <span className="text-xs text-blue-500">Voir le détail →</span>}
                            </div>
                          </div>
                          {!lu && (
                            <div className="flex items-center gap-2 flex-shrink-0 mt-0.5">
                              <span className={`w-2 h-2 rounded-full animate-pulse ${c.dot}`} />
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); markReadM.mutate(id); }}
                                disabled={markReadM.isPending}
                                className="text-xs text-gray-400 hover:text-gray-700 border border-gray-200 rounded px-2 py-0.5 bg-white transition-colors"
                              >
                                Lu
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 bg-white rounded-xl border border-gray-100">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={filtered.length}
              itemsPerPage={NOTIF_PER_PAGE}
              onPageChange={setCurrentPage}
            />
          </div>
        </>
      )}
    </div>
  );
}

// ── Alertes délai marchés tab ──────────────────────────────────────────────
function AlertesDelaiTab({ rows, isLoading, acquitterMutation }) {
  const [currentPage, setCurrentPage] = useState(1);
  const paginated = useMemo(() => rows.slice((currentPage - 1) * 10, currentPage * 10), [rows, currentPage]);
  useEffect(() => { setCurrentPage(1); }, [rows.length]);

  if (isLoading) return <SkeletonRows />;

  return (
    <div>
      <div className="overflow-x-auto rounded-xl border border-gray-100">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              {['Référence', 'Type', 'Fournisseur', 'Échéance', 'Jours restants', 'Niveau', 'Action'].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-bold text-gray-400 uppercase tracking-wider whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-16 text-center text-sm text-gray-400">
                  <Clock size={28} className="mx-auto mb-3 opacity-20" />
                  Aucune alerte délai active
                </td>
              </tr>
            ) : paginated.map((row) => {
              const jours    = getDaysRemaining(row);
              const idAlerte = getAlerteId(row);
              const urgent   = typeof jours === 'number' && jours <= 7;
              const proche   = typeof jours === 'number' && jours <= 14 && !urgent;
              return (
                <tr
                  key={idAlerte}
                  className={`border-t border-gray-100 hover:bg-gray-50 transition-colors ${
                    urgent ? 'bg-red-50' : proche ? 'bg-yellow-50' : ''
                  }`}
                >
                  <td className="px-4 py-3 font-semibold text-gray-800">
                    {row.marche?.reference || row.idMarche?.reference || '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                    {row.marche?.type_acquisition || row.marche?.typeAcquisition || '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {row.fournisseur || row.nomFournisseur || '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                    {fmtDate(row.date_echeance ?? row.dateEcheance)}
                  </td>
                  <td className={`px-4 py-3 font-bold whitespace-nowrap ${
                    urgent ? 'text-red-600' : proche ? 'text-yellow-700' : 'text-gray-800'
                  }`}>
                    {jours != null ? `${jours} j` : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <NiveauBadge niveau={getNiveau(row)} />
                  </td>
                  <td className="px-4 py-3">
                    {row.acquitte ? (
                      <span className="inline-flex items-center gap-1 text-green-600 text-xs font-semibold">
                        <CheckCircle size={13} /> Acquitté
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => acquitterMutation.mutate(idAlerte)}
                        disabled={acquitterMutation.isPending}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
                      >
                        Acquitter
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-3">
        <Pagination
          currentPage={currentPage}
          totalPages={Math.ceil(rows.length / 10)}
          totalItems={rows.length}
          onPageChange={setCurrentPage}
        />
      </div>
    </div>
  );
}

// ── Alertes stock bas tab ──────────────────────────────────────────────────
function AlertesStockTab({ rows, isLoading }) {
  const [currentPage, setCurrentPage] = useState(1);
  const paginated = useMemo(() => rows.slice((currentPage - 1) * 10, currentPage * 10), [rows, currentPage]);
  useEffect(() => { setCurrentPage(1); }, [rows.length]);

  if (isLoading) return <SkeletonRows />;

  return (
    <div>
      <div className="overflow-x-auto rounded-xl border border-gray-100">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              {['Désignation', 'Catégorie', 'Qté disponible', 'Seuil alerte', 'Statut'].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-bold text-gray-400 uppercase tracking-wider whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-16 text-center text-sm text-gray-400">
                  <Package size={28} className="mx-auto mb-3 opacity-20" />
                  Aucun stock bas détecté
                </td>
              </tr>
            ) : paginated.map((row) => {
              const qte    = row.quantiteDisponible ?? row.quantite_disponible ?? 0;
              const seuil  = row.seuilAlerte ?? row.seuil_alerte ?? 0;
              const low    = Number(qte) <= Number(seuil);
              const desig  = row.ressource?.designation ?? row.idRessource?.designation ?? row.id_ressource?.designation ?? '—';
              const cat    = row.ressource?.categorie?.nomCategorie ?? row.ressource?.categorie?.nom_categorie
                ?? row.idRessource?.categorie?.nomCategorie ?? '—';
              return (
                <tr
                  key={row.idStock ?? row.id_stock}
                  className={`border-t border-gray-100 hover:bg-gray-50 transition-colors ${low ? 'bg-red-50' : ''}`}
                >
                  <td className="px-4 py-3 font-semibold text-gray-800">{desig}</td>
                  <td className="px-4 py-3 text-gray-500">{cat}</td>
                  <td className={`px-4 py-3 font-bold ${low ? 'text-red-600' : 'text-gray-800'}`}>{qte}</td>
                  <td className="px-4 py-3 text-gray-500">{seuil}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      low
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-green-50 text-green-700 border-green-200'
                    }`}>
                      {low ? <AlertTriangle size={11} /> : <CheckCircle size={11} />}
                      {low ? 'Stock bas' : 'OK'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-3">
        <Pagination
          currentPage={currentPage}
          totalPages={Math.ceil(rows.length / 10)}
          totalItems={rows.length}
          onPageChange={setCurrentPage}
        />
      </div>
    </div>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────
export default function AlertesPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('notifications');

  const alertesQuery = useQuery({
    queryKey: ['gestionnaire', 'alertes-delai'],
    queryFn: getAlertes,
    staleTime: 0,
  });
  const stockQuery = useQuery({
    queryKey: ['gestionnaire', 'alertes-stock-bas'],
    queryFn: getStockAlertes,
    staleTime: 0,
  });
  // Unread count for tab badge — lightweight query
  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications', 'alertes-unread'],
    queryFn: () => getNotifications(1, 100),
    staleTime: 30_000,
    select: (res) => {
      const d = res.data;
      const arr = Array.isArray(d) ? d : Array.isArray(d?.results) ? d.results : [];
      return arr.filter((n) => !(n.lu ?? n.isRead ?? n.is_read)).length;
    },
  });

  const acquitterMutation = useMutation({
    mutationFn: (id) => acquitterAlerte(id, { acquitte: true }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gestionnaire', 'alertes-delai'] }),
  });

  const alertesRows = useMemo(() => alertesQuery.data?.data || [], [alertesQuery.data?.data]);
  const stockRows   = useMemo(() => stockQuery.data?.data  || [], [stockQuery.data?.data]);

  const activeAlertesCount = useMemo(() => alertesRows.filter((r) => !r.acquitte).length, [alertesRows]);
  const lowStockCount      = stockRows.length;

  return (
    <div className="min-h-screen bg-gray-50">

      {/* ── Sticky header ── */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <h1 className="text-xl font-bold text-gray-900 mb-4">Alertes &amp; Notifications</h1>
          <div className="flex gap-2 flex-wrap">
            <TabBtn active={tab === 'notifications'} onClick={() => setTab('notifications')} badge={unreadCount}>
              <Bell size={14} /> Notifications
            </TabBtn>
            <TabBtn active={tab === 'alertes'} onClick={() => setTab('alertes')} badge={activeAlertesCount || null}>
              <Clock size={14} /> Alertes marchés
            </TabBtn>
            <TabBtn active={tab === 'stock'} onClick={() => setTab('stock')} badge={lowStockCount || null}>
              <Package size={14} /> Stock bas
            </TabBtn>
          </div>
        </div>
      </div>

      {/* ── Content ── */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-7">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          {tab === 'notifications' && <NotificationsTab />}
          {tab === 'alertes' && (
            <AlertesDelaiTab
              rows={alertesRows}
              isLoading={alertesQuery.isLoading}
              acquitterMutation={acquitterMutation}
            />
          )}
          {tab === 'stock' && (
            <AlertesStockTab
              rows={stockRows}
              isLoading={stockQuery.isLoading}
            />
          )}
        </div>
      </div>

    </div>
  );
}
