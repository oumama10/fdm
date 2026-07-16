import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow, isToday, isYesterday, isThisWeek, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { CheckCircle2, AlertCircle, InfoIcon, XCircle } from 'lucide-react';
import { getNotifications, markNotificationAsRead, markAllNotificationsAsRead } from '../../api/notifications';
import PageBackButton from '../../components/ui/PageBackButton';
import Pagination from '../../components/ui/Pagination';
import { useAuthStore } from '../../store/authStore';

const ITEMS_PER_PAGE = 10;

const levelColors = {
  info: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-900', icon: 'text-blue-500' },
  success: { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-900', icon: 'text-green-500' },
  warning: { bg: 'bg-yellow-50', border: 'border-yellow-200', text: 'text-yellow-900', icon: 'text-yellow-500' },
  danger: { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-900', icon: 'text-red-500' },
};

const levelIcons = {
  info: <InfoIcon size={20} />,
  success: <CheckCircle2 size={20} />,
  warning: <AlertCircle size={20} />,
  danger: <XCircle size={20} />,
};

function groupNotificationsByPeriod(notifications) {
  const today = [];
  const yesterday = [];
  const thisWeek = [];
  const older = [];

  notifications.forEach((notif) => {
    const date = parseISO(notif.createdAt ?? notif.created_at);
    if (isToday(date)) today.push(notif);
    else if (isYesterday(date)) yesterday.push(notif);
    else if (isThisWeek(date)) thisWeek.push(notif);
    else older.push(notif);
  });

  return [
    { label: 'Aujourd\'hui', notifications: today },
    { label: 'Hier', notifications: yesterday },
    { label: 'Cette semaine', notifications: thisWeek },
    { label: 'Plus ancien', notifications: older },
  ].filter((group) => group.notifications.length > 0);
}

function NotificationItem({ notif, onMarkAsRead, navigate, userRole }) {
  const colors = levelColors[notif.niveau] || levelColors.info;
  const icon = levelIcons[notif.niveau] || levelIcons.info;
  const date = parseISO(notif.createdAt ?? notif.created_at ?? new Date().toISOString());
  const relativeTime = formatDistanceToNow(date, { locale: fr, addSuffix: true });

  const resolveNotifLink = (lien) => {
    if (!lien) return null;

    // Map old returns links /gestionnaire/retours/{id}/ to query param /gestionnaire/retours?id={id}
    const matchOldReturn = lien.match(/^\/gestionnaire\/retours\/(\d+)\/?$/);
    if (matchOldReturn) {
      return `/gestionnaire/retours?id=${matchOldReturn[1]}`;
    }

    if (userRole === 'chef_service') {
      return lien
        .replace(/^\/gestionnaire\/decharges\//, '/chef/decharges/')
        .replace(/^\/gestionnaire\/demandes\//, '/chef/demandes/');
    }
    return lien;
  };

  const handleClick = async () => {
    if (!notif.lu) {
      await onMarkAsRead(notif.idNotification ?? notif.id_notification);
    }
    const resolvedLink = resolveNotifLink(notif.lien);
    if (resolvedLink) {
      navigate(resolvedLink);
    }
  };

  return (
    <div
      onClick={handleClick}
      className={`p-4 border-l-4 rounded cursor-pointer transition-all ${colors.bg} ${colors.border} hover:shadow-md ${!notif.lu ? 'ring-1 ring-blue-200' : 'opacity-75'}`}
    >
      <div className="flex items-start gap-3">
        <div className={`mt-1 flex-shrink-0 ${colors.icon}`}>{icon}</div>
        <div className="flex-1 min-w-0">
          <p className={`text-sm font-medium ${colors.text} ${!notif.lu ? 'font-semibold' : ''}`}>
            {notif.message}
          </p>
          <p className="text-xs text-gray-500 mt-1">{relativeTime}</p>
          {notif.lien && (
            <p className="text-xs text-blue-600 mt-1">Cliquez pour voir plus</p>
          )}
        </div>
        {!notif.lu && (
          <div className="flex-shrink-0">
            <div className="w-2.5 h-2.5 bg-blue-500 rounded-full mt-1.5 animate-pulse" />
          </div>
        )}
      </div>
    </div>
  );
}

export default function NotificationsPage() {
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const userRole = user?.id_role?.nom_role ?? user?.role ?? '';

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['notifications', 'list-page'],
    queryFn: () => getNotifications(1, 200),
    select: (res) => res.data,
  });

  useEffect(() => { setCurrentPage(1); }, [selectedFilter]);

  const allNotifications = data || [];
  let filtered = allNotifications;
  if (selectedFilter === 'unread') {
    filtered = filtered.filter((n) => !n.lu);
  }

  const totalItems = filtered.length;
  const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);
  const paginated  = filtered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);
  const groups     = groupNotificationsByPeriod(paginated);
  const unreadCount = allNotifications.filter((n) => !n.lu).length;

  const handleMarkAsRead = async (id) => {
    await markNotificationAsRead(id);
    refetch();
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const handleMarkAllAsRead = async () => {
    if (unreadCount > 0) {
      await markAllNotificationsAsRead();
      refetch();
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <PageBackButton />
              <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
              {unreadCount > 0 && (
                <span className="bg-red-500 text-white text-xs font-semibold px-2.5 py-1 rounded-full">
                  {unreadCount}
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllAsRead}
                disabled={isLoading}
                className="text-sm font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50"
              >
                Tout marquer comme lu
              </button>
            )}
          </div>

          {/* Filters */}
          <div className="flex gap-2 mt-4">
            <button
              onClick={() => setSelectedFilter('all')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                selectedFilter === 'all'
                  ? 'bg-blue-100 text-blue-700'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Toutes
            </button>
            <button
              onClick={() => setSelectedFilter('unread')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                selectedFilter === 'unread'
                  ? 'bg-blue-100 text-blue-700'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Non lues ({unreadCount})
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <p className="text-sm">
              {selectedFilter === 'unread'
                ? 'Aucune notification non lue'
                : 'Aucune notification'}
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-6">
              {groups.map((group) => (
                <div key={group.label}>
                  <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-3">
                    {group.label}
                  </h2>
                  <div className="space-y-3">
                    {group.notifications.map((notif) => (
                      <NotificationItem
                        key={notif.idNotification ?? notif.id_notification}
                        notif={notif}
                        onMarkAsRead={handleMarkAsRead}
                        navigate={navigate}
                        userRole={userRole}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 bg-white rounded-xl border border-gray-100">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalItems}
                itemsPerPage={ITEMS_PER_PAGE}
                onPageChange={setCurrentPage}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
