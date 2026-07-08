import { useMemo, useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Pagination from '../../components/ui/Pagination';

// ── Design tokens ─────────────────────────────────────────────────────────
const T = {
  blue: '#7C3AED', lightBlue: '#a855f7',
  textDark: '#0f172a', textMid: '#374151', textMuted: '#64748b',
  border: '#e2e8f0', bgWhite: '#ffffff', bgSubtle: '#f8fafc',
  radius: 12, radiusSm: 8,
};

import {
  createUtilisateur,
  getBatiments,
  getEtablissements,
  getRoles,
  getServices,
  getUtilisateurs,
  updateUtilisateur,
} from '../../api/users';

import UtilisateurFormModal from './UtilisateurFormModal';

function normalizeRole(raw) {
  if (!raw) return null;
  if (typeof raw !== 'object') return null;
  return {
    id_role: raw.id_role ?? raw.idRole ?? raw.id,
    nom_role: raw.nom_role ?? raw.nomRole ?? '',
    description: raw.description ?? '',
  };
}

function normalizeService(raw) {
  if (!raw) return null;
  if (typeof raw !== 'object') return null;
  return {
    id_service: raw.id_service ?? raw.idService ?? raw.id,
    nom_service: raw.nom_service ?? raw.nomService ?? '',
    type_service: raw.type_service ?? raw.typeService ?? '',
    description: raw.description ?? '',
    id_batiment: raw.id_batiment ?? raw.idBatiment ?? '',
  };
}



function normalizeEtablissement(raw) {
  if (!raw) return null;
  if (typeof raw !== 'object') return null;
  return {
    idEtablissement: raw.idEtablissement ?? raw.id_etablissement ?? raw.id,
    nom: raw.nom ?? '',
  };
}

function normalizeBatiment(raw) {
  if (!raw) return null;
  if (typeof raw !== 'object') return null;
  return {
    idBatiment: raw.idBatiment ?? raw.id_batiment ?? raw.id,
    nom: raw.nom ?? '',
    idEtablissement:
      raw.idEtablissement ?? raw.id_etablissement?.id_etablissement ?? raw.id_etablissement,
  };
}

export default function UtilisateursPage() {
  const queryClient = useQueryClient();

  const [filterRole, setFilterRole] = useState('');
  const [filterService, setFilterService] = useState('');
  const [filterActif, setFilterActif] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [formMode, setFormMode] = useState('closed');
  const [selectedUser, setSelectedUser] = useState(null);
  const [formError, setFormError] = useState('');

  const utilisateursQuery = useQuery({
    queryKey: ['users', 'utilisateurs', filterRole, filterService, filterActif],
    queryFn: () =>
      getUtilisateurs({
        ...(filterRole ? { id_role: filterRole } : {}),
        ...(filterService ? { id_service: filterService } : {}),
        ...(filterActif ? { actif: filterActif } : {}),
      }).then((r) => r.data),
    staleTime: 10000,
  });

  const rolesQuery = useQuery({ queryKey: ['users', 'roles'], queryFn: () => getRoles().then((r) => r.data), staleTime: 300000 });
  const servicesQuery = useQuery({ queryKey: ['users', 'services'], queryFn: () => getServices().then((r) => r.data), staleTime: 300000 });
  const etablissementsQuery = useQuery({ queryKey: ['users', 'etablissements'], queryFn: () => getEtablissements().then((r) => r.data), staleTime: 300000 });
  const batimentsQuery = useQuery({ queryKey: ['users', 'batiments'], queryFn: () => getBatiments().then((r) => r.data), staleTime: 300000 });


  const createMutation = useMutation({
    mutationFn: (data) => createUtilisateur(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users', 'utilisateurs'] });
      closeModal();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => updateUtilisateur(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users', 'utilisateurs'] });
      closeModal();
    },
  });

  const rawRows = utilisateursQuery.data || [];

  const roles = useMemo(
    () => (rolesQuery.data || [])
      .map(normalizeRole)
      .filter((item) => item?.id_role && item?.nom_role !== 'fournisseur'),
    [rolesQuery.data]
  );
  const services = useMemo(
    () => (servicesQuery.data || []).map(normalizeService).filter((item) => item?.id_service),
    [servicesQuery.data]
  );
  const etablissements = useMemo(
    () => (etablissementsQuery.data || []).map(normalizeEtablissement).filter((item) => item?.idEtablissement),
    [etablissementsQuery.data]
  );

  const batiments = useMemo(
    () => (batimentsQuery.data || []).map(normalizeBatiment).filter((item) => item?.idBatiment),
    [batimentsQuery.data]
  );

  const roleById = useMemo(() => new Map(roles.map((item) => [String(item.id_role), item])), [roles]);
  const serviceById = useMemo(() => new Map(services.map((item) => [String(item.id_service), item])), [services]);

  const isModalOpen = formMode === 'create' || formMode === 'edit';

  const tableRows = useMemo(
    () =>
      rawRows.map((raw) => {
        const idRoleRaw = raw.id_role ?? raw.idRole;
        const idServiceRaw = raw.id_service ?? raw.idService;
        const roleObj = normalizeRole(raw.role || idRoleRaw) || roleById.get(String(idRoleRaw ?? '')) || null;
        const serviceObj = normalizeService(raw.service || idServiceRaw) || serviceById.get(String(idServiceRaw ?? '')) || null;

        return {
          id_utilisateur: raw.id_utilisateur ?? raw.idUtilisateur ?? raw.id,
          nom_complet: raw.nom_complet ?? raw.nomComplet ?? '',
          email: raw.email ?? '',
          actif: raw.actif ?? raw.is_active ?? raw.isActive ?? false,
          date_creation: raw.date_creation ?? raw.dateCreation ?? null,
          id_role: roleObj,
          id_service: serviceObj,
        };
      }),
    [rawRows, roleById, serviceById]
  );

  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterRole, filterService, filterActif]);

  const paginatedRows = useMemo(() => {
    return tableRows.slice((currentPage - 1) * 10, currentPage * 10);
  }, [tableRows, currentPage]);

  function openCreate() {
    setFormError('');
    setSelectedUser(null);
    setFormMode('create');
  }

  function openEdit(user) {
    setFormError('');
    setSelectedUser(user);
    setFormMode('edit');
  }

  function closeModal() {
    setFormMode('closed');
    setSelectedUser(null);
    setFormError('');
  }

  async function submitForm(payload, { setErrors }) {
    setFormError('');

    try {
      if (formMode === 'create') {
        await createMutation.mutateAsync(payload);
      } else if (selectedUser) {
        await updateMutation.mutateAsync({ id: selectedUser.id_utilisateur, data: payload });
      }
    } catch (error) {
      const data = error?.response?.data;
      if (data && typeof data === 'object') {
        const mapped = {};
        Object.entries(data).forEach(([key, value]) => {
          mapped[key] = Array.isArray(value) ? value[0] : String(value);
        });
        setErrors(mapped);
      } else {
        setFormError('Erreur lors de l’enregistrement de l’utilisateur.');
      }
    }
  }

  async function toggleActif(user) {
    setFormError('');
    try {
      await updateMutation.mutateAsync({
        id: user.id_utilisateur,
        data: { actif: !user.actif },
      });
    } catch (error) {
      const detail = error?.response?.data?.detail;
      setFormError(detail || 'Impossible de modifier le statut actif de ce compte.');
    }
  }

  function formatDateCreation(value) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleDateString('fr-FR');
  }

  const IconFilter = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 6 }}>
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
    </svg>
  );

  return (
    <div style={{ display: 'grid', gap: 16, paddingBottom: 40 }}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: T.textDark }}>Utilisateurs</h2>
        <div style={{ display: 'flex', gap: 10 }}>
          <button style={secondaryBtn} onClick={() => setShowFilters(!showFilters)}>
            <IconFilter /> {showFilters ? 'Masquer filtres' : 'Filtres'}
          </button>
          <button style={primaryBtn} onClick={openCreate}>+ Nouvel utilisateur</button>
        </div>
      </div>

      {/* Table shell */}
      <div style={tableShell}>

        {/* Filter toolbar */}
        {showFilters && (
          <div style={toolbar}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
              <select style={selectStyle} value={filterRole} onChange={(e) => setFilterRole(e.target.value)}>
                <option value="">Tous rôles</option>
                {roles.map((role) => (
                  <option key={role.id_role} value={role.id_role}>{role.nom_role}</option>
                ))}
              </select>
              <select style={selectStyle} value={filterService} onChange={(e) => setFilterService(e.target.value)}>
                <option value="">Tous services</option>
                {services.map((service) => (
                  <option key={service.id_service} value={service.id_service}>{service.nom_service}</option>
                ))}
              </select>
              <select style={selectStyle} value={filterActif} onChange={(e) => setFilterActif(e.target.value)}>
                <option value="">Actif + inactif</option>
                <option value="true">Actif</option>
                <option value="false">Inactif</option>
              </select>
            </div>
          </div>
        )}

        {/* Table */}
        {utilisateursQuery.isLoading ? (
          <div style={{ padding: 20 }}>
            <div style={{ height: 180, borderRadius: T.radiusSm, background: T.bgSubtle }} />
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr>
                  {['Nom complet', 'Email', 'Rôle', 'Service', 'Statut', 'Date de création', 'Actions'].map((h) => (
                    <th key={h} style={thStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: '16px 12px', color: T.textMuted, fontSize: 13 }}>
                      Aucun utilisateur trouvé.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((user) => (
                    <tr
                      key={user.id_utilisateur}
                      style={{ borderTop: `1px solid ${T.border}` }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = T.bgSubtle; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = ''; }}
                    >
                      <td style={{ ...tdStyle, fontWeight: 600, color: T.textDark }}>{user.nom_complet}</td>
                      <td style={{ ...tdStyle, color: T.textMid }}>{user.email}</td>
                      <td style={tdStyle}>
                        {user.id_role?.nom_role
                          ? <span style={roleBadge}>{user.id_role.nom_role.replaceAll('_', ' ')}</span>
                          : <span style={{ color: T.textMuted }}>—</span>}
                      </td>
                      <td style={{ ...tdStyle, color: T.textMid }}>{user.id_service?.nom_service || '—'}</td>
                      <td style={tdStyle}>
                        <span style={user.actif ? activeBadge : inactiveBadge}>
                          {user.actif ? 'Actif' : 'Inactif'}
                        </span>
                      </td>
                      <td style={{ ...tdStyle, color: T.textMuted }}>{formatDateCreation(user.date_creation)}</td>
                      <td style={tdStyle}>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button style={secondaryBtn} onClick={() => openEdit(user)}>Modifier</button>
                          <button
                            style={user.actif ? dangerBtn : secondaryBtn}
                            onClick={() => toggleActif(user)}
                            disabled={updateMutation.isPending}
                          >
                            {user.actif ? 'Désactiver' : 'Activer'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          currentPage={currentPage}
          totalPages={Math.ceil(tableRows.length / 10)}
          totalItems={tableRows.length}
          onPageChange={setCurrentPage}
        />
      </div>

      {formError && (
        <div style={{ color: '#b91c1c', fontSize: 13, padding: '8px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: T.radiusSm }}>
          {formError}
        </div>
      )}

      {isModalOpen && (
        <UtilisateurFormModal
          mode={formMode}
          initialData={selectedUser}
          roles={roles}
          services={services}
          etablissements={etablissements}
          batiments={batiments}
          existingUsers={tableRows}
          isSubmitting={createMutation.isPending || updateMutation.isPending}
          onSubmit={submitForm}
          onClose={closeModal}
        />
      )}
    </div>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────
const tableShell  = { border: `1px solid ${T.border}`, borderRadius: T.radius, overflow: 'hidden', background: T.bgWhite };
const toolbar     = { padding: '12px 16px', background: T.bgSubtle, borderBottom: `1px solid ${T.border}` };
const thStyle     = { padding: '9px 12px', fontSize: 12, fontWeight: 700, color: T.textMuted, textAlign: 'left', borderBottom: `1px solid ${T.border}`, background: T.bgSubtle };
const tdStyle     = { padding: '10px 12px', fontSize: 13, color: T.textMid, verticalAlign: 'middle' };
const selectStyle = { border: `1px solid ${T.border}`, borderRadius: T.radiusSm, padding: '7px 10px', fontSize: 13, color: T.textDark, background: T.bgWhite, width: '100%' };

const primaryBtn  = { border: 'none', borderRadius: T.radiusSm, padding: '8px 14px', background: T.blue, color: '#fff', cursor: 'pointer', fontWeight: 600, fontSize: 13 };
const secondaryBtn = { border: `1px solid ${T.border}`, borderRadius: T.radiusSm, padding: '7px 12px', background: T.bgWhite, color: T.textDark, cursor: 'pointer', fontWeight: 600, fontSize: 13, display: 'inline-flex', alignItems: 'center' };
const dangerBtn   = { border: '1px solid #fca5a5', borderRadius: T.radiusSm, padding: '7px 12px', background: '#fff1f2', color: '#b91c1c', cursor: 'pointer', fontWeight: 600, fontSize: 13 };

const activeBadge   = { display: 'inline-flex', alignItems: 'center', padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600, background: '#bbf7d0', color: '#14532d', border: '1px solid #86efac' };
const inactiveBadge = { display: 'inline-flex', alignItems: 'center', padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600, background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1' };
const roleBadge     = { display: 'inline-flex', alignItems: 'center', padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600, background: '#dbeafe', color: '#1e3a8a', border: '1px solid #93c5fd' };
