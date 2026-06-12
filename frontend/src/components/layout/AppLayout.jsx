import React from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  ClipboardList,
  Gift,
  Upload,
  Database,
  FileText,
  PackageCheck,
  RotateCcw,
  BarChart2,
  Settings,
  Users,
  User,
  Tag,
  LogOut,
  Bell,
  Building,
  Sliders,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import NotificationBell from './NotificationBell';

const sidebarConfig = {
  gestionnaire_magasin: [
    { label: 'Dashboard', path: '/gestionnaire/dashboard', icon: LayoutDashboard },
    { label: 'Stock', path: '/gestionnaire/stock', icon: Package },
    { label: 'Marchés', path: '/gestionnaire/marches', icon: ShoppingBag },
    { label: 'Bons de Commande', path: '/gestionnaire/bons-commande', icon: ClipboardList },
    { label: 'Dons', path: '/gestionnaire/dons', icon: Gift },
    { label: 'Import', path: '/gestionnaire/import', icon: Upload },
    { label: 'Demandes', path: '/gestionnaire/demandes', icon: FileText },
    { label: 'Décharges', path: '/gestionnaire/decharges', icon: PackageCheck },
    { label: 'Retours', path: '/gestionnaire/retours', icon: RotateCcw },
    { label: 'Alertes', path: '/gestionnaire/alertes', icon: Bell },
    { label: 'Statistiques', path: '/gestionnaire/statistiques', icon: BarChart2 },
  ],
  service_financiere: [
    { label: 'Marchés', path: '/financiere/marches', icon: ShoppingBag },
    { label: 'Bons de Commande', path: '/financiere/bons-commande', icon: ClipboardList },
    { label: 'Dons', path: '/financiere/dons', icon: Gift },
    { label: 'Import', path: '/financiere/import', icon: Upload },
    { label: 'Alertes', path: '/financiere/alertes', icon: Bell },
  ],
  chef_service: [
    { label: 'Demandes', path: '/chef/demandes', icon: FileText },
    { label: 'Décharges', path: '/chef/decharges', icon: PackageCheck },
    { label: 'Retours', path: '/chef/retours', icon: RotateCcw },
    { label: 'Personnel', path: '/chef/personnel', icon: Users },
    { label: 'Profil', path: '/chef/profil', icon: User },
  ],
  fournisseur: [
    { label: 'Marchés', path: '/fournisseur/marches', icon: ShoppingBag },
  ],
  admin: [
    { label: 'Utilisateurs', path: '/admin/utilisateurs', icon: Users },
    { label: 'Services', path: '/admin/services', icon: Settings },
    { label: 'Bâtiments', path: '/admin/batiments', icon: Building },
    { label: 'Catégories', path: '/admin/categories', icon: Tag },
    { label: 'Bénéficiaires', path: '/admin/beneficiaires', icon: Users },
    { label: 'Types', path: '/admin/types', icon: Sliders },
  ],
};

const PAGE_TITLES = {
  '/gestionnaire/dashboard': 'Dashboard',
  '/gestionnaire/stock': 'Inventaire',
  '/gestionnaire/marches': 'Marchés',
  '/gestionnaire/bons-commande': 'Bons de Commande',
  '/gestionnaire/dons': 'Dons',
  '/gestionnaire/import': 'Import',
  '/gestionnaire/demandes': 'Demandes',
  '/gestionnaire/decharges': 'Décharges',
  '/gestionnaire/retours': 'Retours',
  '/gestionnaire/alertes': 'Alertes',
  '/gestionnaire/statistiques': 'Statistiques',
  '/financiere/marches': 'Marchés',
  '/financiere/bons-commande': 'Bons de Commande',
  '/financiere/dons': 'Dons',
  '/financiere/import': 'Import',
  '/financiere/alertes': 'Alertes',
  '/chef/demandes': 'Demandes',
  '/chef/decharges': 'Décharges',
  '/chef/retours': 'Retours',
  '/chef/personnel': 'Personnel',
  '/chef/profil': 'Profil',
  '/chef/notifications': 'Notifications',
  '/admin/utilisateurs': 'Utilisateurs',
  '/admin/services': 'Services',
  '/admin/batiments': 'Bâtiments',
  '/admin/categories': 'Catégories',
  '/admin/beneficiaires': 'Bénéficiaires',
  '/admin/types': 'Types Dynamiques',
  '/admin/journal': 'Journal',
};

function pick(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

const PAGE_SUBTITLES = {
  '/gestionnaire/dashboard': "Voici l'état du magasin aujourd'hui",
  '/gestionnaire/stock': "Gestion de l'inventaire et des stocks",
  '/gestionnaire/marches': "Gestion des acquisitions et approvisionnements",
  '/gestionnaire/bons-commande': "Gestion des bons de commande",
  '/gestionnaire/dons': "Gestion des dons",
  '/gestionnaire/import': "Importation de données Excel",
  '/gestionnaire/demandes': "Gestion des demandes de matériel",
  '/gestionnaire/decharges': "Gestion des décharges de matériel",
  '/gestionnaire/retours': "Gestion des retours de matériel",
  '/gestionnaire/alertes': "Gestion des alertes de stock",
  '/gestionnaire/statistiques': "Statistiques et reporting",
};

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bonjour';
  if (hour < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

export default function AppLayout() {
  const { user, logout } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const role = pick(user?.id_role?.nom_role, user?.idRole?.nomRole, user?.role);
  const sidebarItems = sidebarConfig[role] || [];
  const currentTitle = Object.entries(PAGE_TITLES)
    .filter(([path]) => location.pathname.startsWith(path))
    .sort((a, b) => b[0].length - a[0].length)[0]?.[1] || '';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const prenom = pick(user?.first_name, user?.firstName, user?.nom_complet, user?.nomComplet, user?.username, 'Gestionnaire');
  const greeting = getGreeting();
  const todayLabel = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const currentSubtitle = Object.entries(PAGE_SUBTITLES)
    .filter(([path]) => location.pathname === path || location.pathname.startsWith(path + '/'))
    .sort((a, b) => b[0].length - a[0].length)[0]?.[1] || currentTitle || 'Gestion de la plateforme FMPDF';

  return (
    <div className="flex h-screen bg-[#F4F5F7] text-ink">
      <aside
        style={{
          width: 240,
          flexShrink: 0,
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          background: 'linear-gradient(180deg, #7C3AED 0%, #5B21B6 100%)',
          borderRight: '1px solid rgba(255, 255, 255, 0.1)',
        }}
      >
        <div
          style={{
            padding: '24px 20px 20px',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                background: 'rgba(255, 255, 255, 0.2)',
                backdropFilter: 'blur(4px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                border: '1px solid rgba(255, 255, 255, 0.3)',
              }}
            >
              <span
                style={{
                  color: 'white',
                  fontSize: 15,
                  fontWeight: 800,
                }}
              >
                F
              </span>
            </div>
            <div>
              <div
                style={{
                  fontSize: 16,
                  fontWeight: 800,
                  color: 'white',
                  lineHeight: 1.2,
                  letterSpacing: '0.02em',
                }}
              >
                FMPDF
              </div>
              <div style={{ fontSize: 10, color: 'rgba(255, 255, 255, 0.6)', marginTop: 1 }}>Gestion des stocks</div>
            </div>
          </div>
        </div>

        <nav
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <div style={{ padding: '0 12px 6px', fontSize: 10, fontWeight: 700, color: 'rgba(255, 255, 255, 0.45)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Menu</div>
          {sidebarItems.map((item) => {
            const isActive = location.pathname.startsWith(item.path);
            const Icon = item.icon;

            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 14px',
                  borderRadius: 14,
                  border: 'none',
                  cursor: 'pointer',
                  width: '100%',
                  textAlign: 'left',
                  transition: 'all 0.2s ease',
                  background: isActive ? '#ffffff' : 'transparent',
                  color: isActive ? '#7C3AED' : 'rgba(255, 255, 255, 0.75)',
                  boxShadow: isActive ? '0 8px 20px rgba(91, 33, 182, 0.15)' : 'none',
                  fontWeight: isActive ? 700 : 500,
                }}
                onMouseEnter={(event) => {
                  if (!isActive) {
                    event.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
                    event.currentTarget.style.color = '#ffffff';
                  }
                }}
                onMouseLeave={(event) => {
                  if (!isActive) {
                    event.currentTarget.style.background = 'transparent';
                    event.currentTarget.style.color = 'rgba(255, 255, 255, 0.75)';
                  }
                }}
              >
                <Icon size={16} style={{ flexShrink: 0 }} />
                <span style={{ fontSize: 13, fontFamily: "'DM Sans', sans-serif" }}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        <div
          style={{
            padding: '16px 20px',
            borderTop: '1px solid rgba(255, 255, 255, 0.1)',
            flexShrink: 0,
          }}
        >
          <div style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.45)', marginBottom: 4 }}>Connecté en tant que</div>
          <div
            style={{
              display: 'inline-block',
              background: 'rgba(255, 255, 255, 0.15)',
              color: '#ffffff',
              fontSize: 11,
              fontWeight: 600,
              padding: '4px 10px',
              borderRadius: 20,
              border: '1px solid rgba(255, 255, 255, 0.2)',
            }}
          >
            {pick(user?.role, role, 'Gestionnaire')}
          </div>
        </div>
      </aside>

      <main
        style={{
          flex: 1,
          overflowY: 'auto',
          background: 'transparent',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{ flex: 1, padding: '30px 32px 32px' }}>
          <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1
                style={{
                  fontFamily: "'Bricolage Grotesque', sans-serif",
                  fontSize: 28,
                  fontWeight: 700,
                  color: '#111827',
                  margin: 0,
                }}
              >
                {greeting}, {prenom} 👋
              </h1>
              <p
                style={{
                  fontSize: 13,
                  color: 'rgba(0,0,0,0.4)',
                  marginTop: 6,
                }}
              >
                {currentSubtitle} · {todayLabel}
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              {/* Search Input */}
              <div style={{ position: 'relative', width: 220 }} className="hidden md:block">
                <input
                  type="text"
                  placeholder="Rechercher..."
                  style={{
                    width: '100%',
                    padding: '10px 16px 10px 40px',
                    borderRadius: 20,
                    border: '1px solid rgba(0,0,0,0.08)',
                    background: 'rgba(255,255,255,0.8)',
                    fontSize: 13,
                    outline: 'none',
                    transition: 'all 0.2s',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.02)',
                  }}
                  onFocus={(e) => {
                    e.currentTarget.style.border = '1px solid #7C3AED';
                    e.currentTarget.style.background = '#ffffff';
                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(124,58,237,0.08)';
                  }}
                  onBlur={(e) => {
                    e.currentTarget.style.border = '1px solid rgba(0,0,0,0.08)';
                    e.currentTarget.style.background = 'rgba(255,255,255,0.8)';
                    e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.02)';
                  }}
                />
                <svg
                  style={{ position: 'absolute', left: 14, top: 12, color: 'rgba(0,0,0,0.3)' }}
                  width="15"
                  height="15"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  viewBox="0 0 24 24"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <NotificationBell />
                <div
                  style={{
                    height: 28,
                    width: 1,
                    background: 'rgba(0,0,0,0.08)',
                    margin: '0 4px',
                  }}
                />
                
                {/* User Profile Container */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 12,
                      background: 'linear-gradient(135deg, #7C3AED 0%, #C084FC 100%)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      fontWeight: 700,
                      fontSize: 14,
                      boxShadow: '0 4px 12px rgba(124, 58, 237, 0.25)',
                    }}
                  >
                    {prenom.charAt(0).toUpperCase()}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }} className="hidden sm:flex">
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#111827', lineHeight: 1.2 }}>{prenom}</span>
                    <span style={{ fontSize: 10, color: 'rgba(0,0,0,0.4)', marginTop: 1 }}>
                      {role === 'gestionnaire_magasin' ? 'Gestionnaire' : role === 'service_financiere' ? 'Service Financier' : role === 'chef_service' ? 'Chef Service' : role === 'admin' ? 'Administrateur' : 'Utilisateur'}
                    </span>
                  </div>
                </div>

                <button
                  onClick={handleLogout}
                  type="button"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 38,
                    height: 38,
                    borderRadius: 10,
                    color: 'rgba(0,0,0,0.4)',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    marginLeft: 4,
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(0,0,0,0.05)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  title="Déconnexion"
                >
                  <LogOut size={18} />
                </button>
              </div>
            </div>
          </div>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
