import { useState, useMemo, useEffect } from 'react';
import Pagination from '../../components/ui/Pagination';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../store/authStore';
import { getBeneficiaires, createBeneficiaire, updateBeneficiaire, deleteBeneficiaire, getTypesBeneficiaire } from '../../api/users';

// ── Design tokens ─────────────────────────────────────────────────────────
const C = {
  green:      '#0F6E56',
  lightGreen: '#1D9E75',
  textDark:   '#0f172a',
  textMid:    '#374151',
  textMuted:  '#64748b',
  border:     '#e2e8f0',
  bgWhite:    '#ffffff',
  bgSubtle:   '#f8fafc',
  danger:     '#ef4444',
  dangerBg:   '#fef2f2',
  radius:     12,
  radiusSm:   8,
};

const ROLE_LABELS = {
  chef_service:   'Chef de Service',
  fonctionnaire:  'Fonctionnaire',
  secretariat:    'Secrétariat',
  salle_de_cours: 'Salle de cours',
  prof:           'Prof',
  personnel:      'Personnel',
};

// Resolve role code from a beneficiaire object:
// 1. Try type_beneficiaire_display.nom (proper FK)
// 2. Fallback: check if b.nom itself is a role code (seeded data)
function getBenefRole(b) {
  const fromType = b?.typeBeneficiaireDisplay?.nom ?? b?.type_beneficiaire_display?.nom;
  if (fromType) return fromType;
  const nomLower = (b?.nom || '').toLowerCase().replace(/\s+/g, '_');
  return Object.prototype.hasOwnProperty.call(ROLE_LABELS, nomLower) ? nomLower : null;
}

function getTypeLabel(roleCode) {
  return ROLE_LABELS[roleCode] || '—';
}

export default function PersonnelPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const serviceId = user?.service?.id;
  const serviceName = user?.service?.nom || '—';

  const [showForm, setShowForm] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editItem, setEditItem] = useState(null);
  const [nom, setNom] = useState('');
  const [id_type_beneficiaire, setIdTypeBeneficiaire] = useState('');
  const [formError, setFormError] = useState('');

  const benefQuery = useQuery({
    queryKey: ['chef', 'beneficiaires', serviceId],
    queryFn: () => getBeneficiaires({ id_service: serviceId }),
    enabled: Boolean(serviceId),
    staleTime: 30_000,
  });
  const beneficiaires = benefQuery.data?.data || [];

  const filteredBeneficiaires = useMemo(() => {
    if (!searchQuery.trim()) return beneficiaires;
    const q = searchQuery.toLowerCase();
    return beneficiaires.filter((b) => {
      const nomMatch = (b.nom || '').toLowerCase().includes(q);
      const roleMatch = getTypeLabel(getBenefRole(b)).toLowerCase().includes(q);
      return nomMatch || roleMatch;
    });
  }, [beneficiaires, searchQuery]);

  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const paginatedBeneficiaires = useMemo(() => {
    return filteredBeneficiaires.slice((currentPage - 1) * 10, currentPage * 10);
  }, [filteredBeneficiaires, currentPage]);

  const typesQuery = useQuery({
    queryKey: ['chef', 'types-beneficiaire'],
    queryFn: () => getTypesBeneficiaire(),
    staleTime: 60_000,
  });
  const typesBeneficiaire = typesQuery.data?.data || [];

  const createMut = useMutation({
    mutationFn: createBeneficiaire,
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['chef', 'beneficiaires'] }); closeForm(); },
    onError: (e) => setFormError(e?.response?.data?.detail || 'Erreur lors de la création.'),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }) => updateBeneficiaire(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['chef', 'beneficiaires'] }); closeForm(); },
    onError: (e) => setFormError(e?.response?.data?.detail || 'Erreur lors de la modification.'),
  });

  const deleteMut = useMutation({
    mutationFn: deleteBeneficiaire,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['chef', 'beneficiaires'] }),
    onError: (e) => setFormError(e?.response?.data?.detail || 'Erreur lors de la suppression.'),
  });

  function openCreate() {
    setEditItem(null);
    setNom('');
    setIdTypeBeneficiaire('');
    setFormError('');
    setShowForm(true);
  }

  function openEdit(item) {
    setEditItem(item);
    setNom(item.nom);
    setIdTypeBeneficiaire(String(item.id_type_beneficiaire ?? item.idTypeBeneficiaire ?? ''));
    setFormError('');
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditItem(null);
    setNom('');
    setIdTypeBeneficiaire('');
    setFormError('');
  }

  function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    if (!nom.trim()) { setFormError('Le nom est requis.'); return; }
    if (!id_type_beneficiaire) { setFormError('Le type de bénéficiaire est requis.'); return; }
    const payload = { nom: nom.trim(), id_type_beneficiaire: Number(id_type_beneficiaire), id_service: serviceId };
    if (editItem) {
      const id = editItem.idBeneficiaire ?? editItem.id_beneficiaire;
      updateMut.mutate({ id, data: payload });
    } else {
      createMut.mutate(payload);
    }
  }

  function handleDelete(item) {
    const id = item.idBeneficiaire ?? item.id_beneficiaire;
    if (window.confirm(`Supprimer "${item.nom}" ?`)) {
      deleteMut.mutate(id);
    }
  }

  if (!serviceId) {
    return (
      <div style={card}>
        <p style={{ color: C.textMuted, fontSize: 14 }}>
          Veuillez d'abord sélectionner votre service dans la page <strong>Profil</strong>.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 20, paddingBottom: 40, maxWidth: 720 }}>

      {/* ── Header ── */}
      <div style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: C.green }}>
              Personnel & Bénéficiaires
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: C.textMuted }}>
              Service : <strong>{serviceName}</strong> — Gérez les bénéficiaires de votre service.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-1.5 rounded-xl border border-gray-200 px-4 py-2 text-[12px] font-bold shadow-sm transition-all duration-200 ${
                showFilters ? 'bg-gray-100 text-gray-800' : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 2 }}>
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
              </svg>
              {showFilters ? 'Masquer filtres' : 'Filtres'}
            </button>
            <button
              onClick={openCreate}
              className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-[12px] font-bold text-white shadow-sm transition-all duration-200 hover:bg-blue-700 hover:shadow-md"
            >
              + Ajouter
            </button>
          </div>
        </div>
        <div style={{ height: 3, background: C.lightGreen, borderRadius: 2, margin: '16px -24px 0' }} />
      </div>

      {/* ── Filters ── */}
      {showFilters && (
        <div style={{
          display: 'flex', gap: 10, padding: '12px 16px',
          background: C.bgSubtle, borderRadius: C.radius,
          border: `1px solid ${C.border}`
        }}>
          <input
            type="text"
            placeholder="Rechercher par nom ou rôle..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '10px 14px',
              fontSize: 14,
              color: C.textDark,
              background: C.bgWhite,
              border: `1px solid ${C.border}`,
              borderRadius: C.radiusSm,
              boxSizing: 'border-box',
              outline: 'none',
              fontFamily: 'inherit'
            }}
          />
        </div>
      )}

      {/* ── Inline form ── */}
      {showForm && (
        <div style={card}>
          <h3 style={{ margin: '0 0 14px', fontSize: 15, fontWeight: 600, color: C.textDark }}>
            {editItem ? 'Modifier le bénéficiaire' : 'Nouveau bénéficiaire'}
          </h3>
          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 14 }}>
            <label style={{ display: 'grid', gap: 5 }}>
              <span style={labelStyle}>Nom</span>
              <input
                style={inputStyle}
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="Nom du bénéficiaire"
                autoFocus
              />
            </label>
            <label style={{ display: 'grid', gap: 5 }}>
              <span style={labelStyle}>Type / Rôle</span>
              <select style={inputStyle} value={id_type_beneficiaire} onChange={(e) => setIdTypeBeneficiaire(e.target.value)}>
                <option value="">-- Choisir un type --</option>
                {typesBeneficiaire.map((t) => {
                  const tid = t.idTypeBeneficiaire ?? t.id_type_beneficiaire;
                  return (
                    <option key={tid} value={tid}>{getTypeLabel(t.nom)}</option>
                  );
                })}
              </select>
            </label>
            {formError && (
              <div style={{ fontSize: 13, color: C.danger, fontWeight: 500 }}>{formError}</div>
            )}
            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-[12px] font-bold text-white shadow-sm transition-all duration-200 hover:bg-blue-700 hover:shadow-md disabled:opacity-50"
                disabled={createMut.isPending || updateMut.isPending}
              >
                {editItem ? 'Enregistrer' : 'Créer'}
              </button>
              <button
                type="button"
                className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2 text-[12px] font-bold text-gray-700 shadow-sm transition-all duration-200 hover:bg-gray-50"
                onClick={closeForm}
              >
                Annuler
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Table ── */}
      <div style={tableShell}>
        {benefQuery.isLoading || typesQuery.isLoading ? (
          <div style={{ padding: 20 }}>
            <div style={{ height: 120, borderRadius: C.radiusSm, background: C.bgSubtle }} />
          </div>
        ) : filteredBeneficiaires.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: C.textMuted, fontSize: 14 }}>
            Aucun bénéficiaire trouvé.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr>
                <th style={thStyle}>Nom</th>
                <th style={thStyle}>Type</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedBeneficiaires.map((b) => {
                const bid = b.idBeneficiaire ?? b.id_beneficiaire;
                const bRole = getBenefRole(b);
                return (
                  <tr key={bid} style={{ borderTop: `1px solid ${C.border}` }}>
                    <td style={tdStyle}>{b.nom}</td>
                    <td style={tdStyle}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center',
                        padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600,
                        background: bRole === 'personnel' ? '#dbeafe' : '#f1f5f9',
                        color: bRole === 'personnel' ? '#1e3a8a' : '#475569',
                        border: `1px solid ${bRole === 'personnel' ? '#93c5fd' : '#cbd5e1'}`,
                      }}>
                        {getTypeLabel(bRole)}
                      </span>
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                        <button
                          className="rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-600 border border-blue-100 transition-all hover:bg-blue-100 hover:text-blue-700"
                          onClick={() => openEdit(b)}
                        >
                          Modifier
                        </button>
                        <button
                          className="rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-600 border border-red-100 transition-all hover:bg-red-100 hover:text-red-700 disabled:opacity-50"
                          onClick={() => handleDelete(b)}
                          disabled={deleteMut.isPending}
                        >
                          Supprimer
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <Pagination
          currentPage={currentPage}
          totalPages={Math.ceil(filteredBeneficiaires.length / 10)}
          totalItems={filteredBeneficiaires.length}
          onPageChange={setCurrentPage}
        />
      </div>
    </div>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────
const card = {
  background: C.bgWhite, border: `1px solid ${C.border}`,
  borderRadius: C.radius, padding: '20px 24px',
};
const tableShell = {
  border: `1px solid ${C.border}`, borderRadius: C.radius,
  overflow: 'hidden', background: C.bgWhite,
};
const labelStyle = {
  fontSize: 12, fontWeight: 600, color: C.textMuted,
  textTransform: 'uppercase', letterSpacing: '0.04em',
};
const inputStyle = {
  width: '100%', padding: '10px 14px', fontSize: 14,
  color: C.textDark, background: C.bgWhite,
  border: `1px solid ${C.border}`, borderRadius: C.radiusSm,
  boxSizing: 'border-box', outline: 'none', fontFamily: 'inherit',
};
const thStyle = {
  padding: '10px 14px', fontSize: 12, fontWeight: 700,
  color: C.textMuted, textAlign: 'left',
  borderBottom: `1px solid ${C.border}`, background: C.bgSubtle,
};
const tdStyle = {
  padding: '10px 14px', fontSize: 14, color: C.textMid, verticalAlign: 'middle',
};
const btnPrimary = {
  border: 'none', borderRadius: C.radiusSm,
  padding: '9px 16px', fontSize: 13, fontWeight: 600,
  background: C.green, color: '#fff', cursor: 'pointer',
};
const btnSecondary = {
  border: `1px solid ${C.border}`, borderRadius: C.radiusSm,
  padding: '9px 16px', fontSize: 13, fontWeight: 500,
  background: C.bgWhite, color: C.textMid, cursor: 'pointer',
};
const btnSmall = {
  border: `1px solid ${C.border}`, borderRadius: 6,
  padding: '5px 10px', fontSize: 12, fontWeight: 500,
  background: C.bgWhite, color: C.textMid, cursor: 'pointer',
};
