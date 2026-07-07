import { useMemo, useState, useEffect } from 'react';
import Pagination from '../../components/ui/Pagination';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';

import { confirmerReception, getMarches } from '../../api/procurement';
import { useAuthStore } from '../../store/authStore';
import { MARCHE_STATUT_LABELS, TYPE_ACQUISITION_LABELS, StatusBadge } from '@/constants/statuts.jsx';
import NotificationBell from '../../components/layout/NotificationBell';

// ── Design tokens ──────────────────────────────────────────────────────────
const T = {
  blue: '#7C3AED', lightBlue: '#a855f7',
  textDark: '#111827', textMid: '#374151', textMuted: '#64748b',
  border: 'rgba(0,0,0,0.05)', bgWhite: '#ffffff', bgSubtle: 'rgba(248, 250, 252, 0.7)',
  radius: 20, radiusSm: 12,
};

function pickValue(obj, keys, fallback = '') {
  if (!obj) return fallback;
  for (const key of keys) {
    const value = obj?.[key];
    if (value !== undefined && value !== null && `${value}`.trim() !== '') return value;
  }
  return fallback;
}

function receptionDate(etapes) {
  if (!Array.isArray(etapes)) return null;
  const etape = etapes.find((e) => (e.nom_etape ?? e.nomEtape) === 'receptionne_magasin');
  return etape?.date_fin ?? etape?.dateFin ?? null;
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
  
  if (diffDays < 0) {
    return `Retard de ${Math.abs(diffDays)} jrs`;
  }
  return `Reste ${diffDays} jrs`;
}

export default function MarchesListPage({ fixedType = null }) {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, logout } = useAuthStore();

  const [filterFournisseur, setFilterFournisseur] = useState('');
  const [filterDateFrom,    setFilterDateFrom]    = useState('');
  const [filterDateTo,      setFilterDateTo]      = useState('');
  const [showFilters,       setShowFilters]       = useState(false);

  const marchesQuery = useQuery({
    queryKey: ['procurement', 'marches', fixedType || ''],
    queryFn: () => getMarches(fixedType ? { type_acquisition: fixedType } : {}),
    staleTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });

  const confirmerMutation = useMutation({
    mutationFn: (marcheId) => confirmerReception(marcheId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procurement'] });
      queryClient.invalidateQueries({ queryKey: ['resources'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['gestionnaire'] });
    },
  });

  const role = user?.id_role?.nom_role || user?.role;
  const canCreate = role === 'gestionnaire_magasin' || role === 'service_financiere' || role === 'admin';
  const basePrefix = location.pathname.startsWith('/financiere') ? '/financiere' : '/gestionnaire';

  const pageTitle =
    fixedType === 'marche' ? 'Marchés' :
    fixedType === 'bon_commande' ? 'Bons de Commande' :
    fixedType === 'donation' ? 'Dons' : 'Marchés';
  const buttonLabel =
    fixedType === 'marche' ? 'Ajouter un marché' :
    fixedType === 'bon_commande' ? 'Ajouter un bon de commande' :
    fixedType === 'donation' ? 'Ajouter un don' : 'Nouveau Marché';

  const marches = useMemo(() => {
    const rows = marchesQuery.data?.data?.results ?? marchesQuery.data?.data ?? [];
    const normalized = rows.map((m) => ({
      ...m,
      id_marche: m.id_marche ?? m.idMarche,
      type_acquisition: m.type_acquisition ?? m.typeAcquisition,
      id_fournisseur: m.id_fournisseur ?? m.idFournisseur,
      date_attribution: m.date_attribution ?? m.dateAttribution,
      date_livraison_prevue: m.date_livraison_prevue ?? m.dateLivraisonPrevue,
      date_creation: m.date_creation ?? m.dateCreation,
      fournisseur: m.fournisseur ?? m.id_fournisseur ?? m.idFournisseur,
      import_excel: m.import_excel ?? m.importExcel ?? null,
    }));
    return normalized
      .filter((m) => (filterFournisseur ? String(m.id_fournisseur || '') === filterFournisseur : true))
      .filter((m) => (filterDateFrom ? m.date_creation >= filterDateFrom : true))
      .filter((m) => (filterDateTo   ? m.date_creation <= filterDateTo   : true))
      .map((m) => ({ ...m, date_reception: receptionDate(m.etapes) }));
  }, [marchesQuery.data?.data, filterFournisseur, filterDateFrom, filterDateTo]);

  const marchesWithExtractedInfo = useMemo(
    () =>
      marches.map((m) => ({
        ...m,
        titre_extrait:
          pickValue(m.import_excel, ['titre_fichier', 'titreFichier'], '') ||
          pickValue(m.import_excel, ['reference_document', 'referenceDocument', 'reference'], '') ||
          m.reference,
        fournisseur_extrait:
          pickValue(m.import_excel, ['fournisseur_denomination', 'fournisseurDenomination'], '') ||
          m.fournisseur?.nom_societe ||
          '—',
      })),
    [marches]
  );

  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterFournisseur, filterDateFrom, filterDateTo]);

  const paginatedMarches = useMemo(() => {
    return marchesWithExtractedInfo.slice((currentPage - 1) * 10, currentPage * 10);
  }, [marchesWithExtractedInfo, currentPage]);

  const fournisseurs = useMemo(() => {
    const map = new Map();
    (marchesQuery.data?.data?.results ?? marchesQuery.data?.data ?? []).forEach((m) => {
      const fournisseurId = m.id_fournisseur ?? m.idFournisseur;
      const fournisseurNom = m.fournisseur?.nom_societe ?? m.fournisseur?.nomSociete;
      if (fournisseurId && fournisseurNom) map.set(String(fournisseurId), fournisseurNom);
    });
    return Array.from(map.entries()).map(([id, nom]) => ({ id, nom }));
  }, [marchesQuery.data?.data]);

  const IconFilter = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 6 }}>
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
    </svg>
  );

  return (
    <div style={{ display: 'grid', gap: 16, paddingBottom: 40 }}>
      {/* Action Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: T.textDark, margin: 0 }}>{pageTitle}</h2>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            style={btnSecondary}
            onClick={() => setShowFilters(!showFilters)}
          >
            <IconFilter /> {showFilters ? 'Masquer filtres' : 'Filtres'}
          </button>
          {canCreate && (
            <button
              style={btnPrimary}
              onClick={() => {
                const basePath = fixedType === 'bon_commande' ? 'bons-commande' : fixedType === 'donation' ? 'dons' : 'marches';
                navigate(`${basePrefix}/${basePath}/nouveau`);
              }}
            >
              + {buttonLabel}
            </button>
          )}
        </div>
      </div>

      <div style={tableShell}>
        {/* Toolbar / filters */}
        {showFilters && (
          <div style={toolbar}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
              <select style={selectStyle} value={filterFournisseur} onChange={(e) => setFilterFournisseur(e.target.value)}>
                <option value="">Tous fournisseurs</option>
                {fournisseurs.map((f) => (
                  <option key={f.id} value={f.id}>{f.nom}</option>
                ))}
              </select>
              <input
                type="date"
                style={selectStyle}
                value={filterDateFrom}
                onChange={(e) => setFilterDateFrom(e.target.value)}
                placeholder="Date début"
              />
              <input
                type="date"
                style={selectStyle}
                value={filterDateTo}
                onChange={(e) => setFilterDateTo(e.target.value)}
                placeholder="Date fin"
              />
            </div>
          </div>
        )}

        {/* Table */}
        {marchesQuery.isLoading ? (
          <div style={{ padding: '24px 16px', color: T.textMuted, fontSize: 13 }}>
            Chargement…
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr>
                  {['Titre', 'Type', 'Fournisseur', 'Statut', 'Date création', 'Date d\'attribution', 'Délai restant', 'Action'].map((h) => (
                    <th key={h} style={thStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {marchesWithExtractedInfo.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: '16px 12px', color: T.textMuted, fontSize: 13 }}>
                      Aucun marché trouvé.
                    </td>
                  </tr>
                ) : (
                  paginatedMarches.map((m) => {
                    const isPending = m.statut === 'en_attente_livraison';
                    const isConfirming = confirmerMutation.isPending && confirmerMutation.variables === m.id_marche;
                    const remainingDays = getRemainingDays(m.date_livraison_prevue, m.date_reception, m.statut);
                    const isOverdue = remainingDays.startsWith('Retard');
                    return (
                      <tr
                        key={m.id_marche}
                        style={{ cursor: 'pointer', borderTop: `1px solid ${T.border}`, transition: 'background 0.1s' }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = T.bgSubtle; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = ''; }}
                        onClick={() => {
                          if (m.id_marche) {
                            const basePath = fixedType === 'bon_commande' ? 'bons-commande' : fixedType === 'donation' ? 'dons' : 'marches';
                            navigate(`${basePrefix}/${basePath}/${m.id_marche}`);
                          }
                        }}
                      >
                        <td style={{ ...tdStyle, fontWeight: 600, color: T.textDark }}>{m.titre_extrait || '—'}</td>
                        <td style={tdStyle}><StatusBadge map={TYPE_ACQUISITION_LABELS} value={m.type_acquisition} /></td>
                        <td style={{ ...tdStyle, color: T.textMid }}>{m.fournisseur_extrait}</td>
                        <td style={tdStyle}><StatusBadge map={MARCHE_STATUT_LABELS} value={m.statut} /></td>
                        <td style={{ ...tdStyle, color: T.textMid }}>
                          {m.date_creation ? new Date(m.date_creation).toLocaleDateString('fr-FR') : '—'}
                        </td>
                        <td style={{ ...tdStyle, color: T.textMid }}>
                          {m.date_attribution ? new Date(m.date_attribution).toLocaleDateString('fr-FR') : '—'}
                        </td>
                        <td style={{
                          ...tdStyle,
                          fontWeight: 600,
                          color: m.statut === 'en_attente_livraison' ? (isOverdue ? '#dc2626' : '#b45309') : T.textMuted,
                        }}>
                          {remainingDays}
                        </td>
                        <td style={tdStyle} onClick={(e) => e.stopPropagation()}>
                          {isPending && (
                            <button
                              style={btnConfirmer}
                              disabled={isConfirming}
                              onClick={() => confirmerMutation.mutate(m.id_marche)}
                            >
                              {isConfirming ? '…' : 'Confirmer réception'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
        <Pagination
          currentPage={currentPage}
          totalPages={Math.ceil(marchesWithExtractedInfo.length / 10)}
          totalItems={marchesWithExtractedInfo.length}
          onPageChange={setCurrentPage}
        />
      </div>
    </div>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────
const tableShell  = {
  border: '1px solid rgba(255, 255, 255, 0.70)',
  borderRadius: 24,
  overflow: 'hidden',
  background: 'rgba(255, 255, 255, 0.85)',
  boxShadow: '0 12px 32px rgba(15, 23, 42, 0.04)',
  backdropFilter: 'blur(12px)',
};
const toolbar     = { padding: '16px 20px', background: 'rgba(248, 250, 252, 0.5)', borderBottom: `1px solid rgba(0,0,0,0.04)` };
const thStyle     = { padding: '14px 16px', fontSize: 11, fontWeight: 700, color: 'rgba(15, 23, 42, 0.5)', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left', borderBottom: `1px solid rgba(0,0,0,0.04)`, background: 'rgba(248, 250, 252, 0.9)' };
const tdStyle     = { padding: '14px 16px', fontSize: 13, color: '#374151', verticalAlign: 'middle', borderBottom: '1px solid rgba(0,0,0,0.03)' };
const selectStyle = { border: `1px solid rgba(15, 23, 42, 0.08)`, borderRadius: 12, padding: '10px 14px', fontSize: 13, color: '#111827', background: '#fff', width: '100%', outline: 'none', transition: 'all 0.2s' };
const btnPrimary  = { border: 'none', borderRadius: 12, padding: '10px 18px', background: '#7C3AED', color: '#fff', cursor: 'pointer', fontWeight: 700, fontSize: 13, boxShadow: '0 4px 12px rgba(124, 58, 237, 0.18)', transition: 'all 0.2s' };
const btnSecondary = { border: `1px solid rgba(15, 23, 42, 0.08)`, borderRadius: 12, padding: '10px 18px', background: '#fff', color: '#111827', cursor: 'pointer', fontWeight: 600, fontSize: 13, display: 'inline-flex', alignItems: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.02)', transition: 'all 0.2s' };
const btnConfirmer = { border: `1px solid #16a34a`, borderRadius: 10, padding: '5px 10px', background: '#ecfdf5', color: '#16a34a', cursor: 'pointer', fontWeight: 600, fontSize: 12, whiteSpace: 'nowrap', transition: 'all 0.2s' };
