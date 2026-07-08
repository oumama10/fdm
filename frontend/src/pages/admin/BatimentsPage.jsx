import { useMemo, useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building, Plus, Pencil, Trash2, Search } from 'lucide-react';
import Pagination from '../../components/ui/Pagination';

import {
  createBatiment,
  deleteBatiment,
  getBatiments,
  getEtablissements,
  updateBatiment,
} from '../../api/users';

function BatimentFormModal({ mode, initialData, etablissements, onClose, onSubmit, isSubmitting }) {
  const [form, setForm] = useState({
    nom: initialData?.nom || '',
    id_etablissement: String(initialData?.idEtablissement ?? initialData?.id_etablissement ?? ''),
  });
  const [errors, setErrors] = useState({});

  function setField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  }

  async function handleSave() {
    const nextErrors = {};
    if (!form.nom.trim()) nextErrors.nom = 'Ce champ est requis.';
    if (!form.id_etablissement) nextErrors.id_etablissement = 'Veuillez choisir un établissement.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      nom: form.nom.trim(),
      id_etablissement: Number(form.id_etablissement),
    };

    await onSubmit?.(payload, { setErrors });
  }

  return (
    <div style={backdropStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <h3 style={{ marginTop: 0, marginBottom: 16, fontSize: 18, fontWeight: 600 }}>
          {mode === 'create' ? 'Nouveau bâtiment' : 'Modifier bâtiment'}
        </h3>

        <div style={{ display: 'grid', gap: 14 }}>
          <label style={labelStyle}>
            Nom du bâtiment
            <input
              style={inputStyle}
              placeholder="Ex: Bloc A"
              value={form.nom}
              onChange={(e) => setField('nom', e.target.value)}
            />
            {errors.nom ? <span style={errStyle}>{errors.nom}</span> : null}
          </label>

          <label style={labelStyle}>
            Établissement
            <select
              style={inputStyle}
              value={form.id_etablissement}
              onChange={(e) => setField('id_etablissement', e.target.value)}
            >
              <option value="">-- Choisir un établissement --</option>
              {etablissements.map((et) => {
                const etabId = et.idEtablissement ?? et.id_etablissement;
                return (
                  <option key={etabId} value={etabId}>{et.nom}</option>
                );
              })}
            </select>
            {errors.id_etablissement ? <span style={errStyle}>{errors.id_etablissement}</span> : null}
          </label>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
          <button style={secBtn} onClick={onClose}>Annuler</button>
          <button style={priBtn} onClick={handleSave} disabled={isSubmitting}>
            {isSubmitting ? 'Enregistrement...' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function BatimentsPage() {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState('closed');
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const etabQ = useQuery({ queryKey: ['users', 'etablissements'], queryFn: () => getEtablissements(), staleTime: 60000 });
  const batQ = useQuery({ queryKey: ['users', 'batiments'], queryFn: () => getBatiments(), staleTime: 60000 });

  const createM = useMutation({
    mutationFn: createBatiment,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users', 'batiments'] });
      close();
    },
  });

  const updateM = useMutation({
    mutationFn: ({ id, data }) => updateBatiment(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users', 'batiments'] });
      close();
    },
  });

  const deleteM = useMutation({
    mutationFn: deleteBatiment,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users', 'batiments'] }),
  });

  const etablissements = useMemo(() => etabQ.data?.data || [], [etabQ.data?.data]);
  const batiments = useMemo(() => batQ.data?.data || [], [batQ.data?.data]);

  const etabMap = useMemo(() => {
    const m = {};
    etablissements.forEach((e) => {
      m[e.idEtablissement ?? e.id_etablissement] = e;
    });
    return m;
  }, [etablissements]);

  function getEtabName(b) {
    const etabId = b.idEtablissement ?? b.id_etablissement;
    return etabMap[etabId]?.nom || '—';
  }

  const filteredBatiments = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return batiments;
    return batiments.filter((b) => {
      const nom = (b.nom || '').toLowerCase();
      const etabName = getEtabName(b).toLowerCase();
      return nom.includes(q) || etabName.includes(q);
    });
  }, [batiments, searchQuery, etabMap]);

  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, batiments.length]);

  const paginatedBatiments = useMemo(() => {
    return filteredBatiments.slice((currentPage - 1) * 10, currentPage * 10);
  }, [filteredBatiments, currentPage]);

  function open(bat) {
    setError('');
    setSelected(bat);
    setMode(bat ? 'edit' : 'create');
  }

  function close() {
    setMode('closed');
    setSelected(null);
    setError('');
  }

  async function submit(payload, { setErrors }) {
    setError('');
    try {
      if (mode === 'create') {
        await createM.mutateAsync(payload);
      } else if (selected) {
        const id = selected.idBatiment ?? selected.id_batiment;
        await updateM.mutateAsync({ id, data: payload });
      }
    } catch (err) {
      const d = err?.response?.data;
      if (d && typeof d === 'object') {
        const mapped = {};
        Object.entries(d).forEach(([k, v]) => {
          mapped[k] = Array.isArray(v) ? v[0] : String(v);
        });
        setErrors(mapped);
      } else {
        setError("Erreur lors de l'enregistrement.");
      }
    }
  }

  function handleDelete(bat) {
    const id = bat.idBatiment ?? bat.id_batiment;
    if (!window.confirm(`Supprimer le bâtiment "${bat.nom}" ?`)) return;
    deleteM.mutate(id);
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 10 }}>
          <Building size={24} /> Bâtiments
        </h1>
        <button style={priBtn} onClick={() => open(null)}>
          <Plus size={16} style={{ marginRight: 6 }} /> Nouveau bâtiment
        </button>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <div style={{ position: 'relative', width: 'min(300px, 100%)' }}>
          <Search size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
          <input
            type="text"
            placeholder="Rechercher un bâtiment..."
            style={{ ...inputStyle, paddingLeft: 34, width: '100%' }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div style={{ border: '1px solid #e5e7eb', borderRadius: 12, background: '#fff', overflow: 'hidden' }}>
        {batQ.isLoading ? (
          <div style={{ padding: 24, textAlign: 'center' }}>
            <div style={{ height: 160, borderRadius: 8, background: '#f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6b7280' }}>
              Chargement des données...
            </div>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ background: '#f9fafb', textAlign: 'left' }}>
                <th style={thS}>Nom bâtiment</th>
                <th style={thS}>Établissement</th>
                <th style={thS}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredBatiments.length === 0 ? (
                <tr>
                  <td colSpan={3} style={{ padding: 20, textAlign: 'center', color: '#6b7280' }}>
                    Aucun bâtiment trouvé.
                  </td>
                </tr>
              ) : (
                paginatedBatiments.map((b) => {
                  const batId = b.idBatiment ?? b.id_batiment;
                  return (
                    <tr
                      key={batId}
                      style={{ borderTop: '1px solid #f3f4f6' }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = '#f9fafb'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = ''; }}
                    >
                      <td style={{ ...tdS, fontWeight: 500, color: '#111827' }}>{b.nom}</td>
                      <td style={tdS}>{getEtabName(b)}</td>
                      <td style={tdS}>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button style={secBtn} title="Modifier" onClick={() => open(b)}>
                            <Pencil size={14} />
                          </button>
                          <button style={deleteBtnStyle} title="Supprimer" onClick={() => handleDelete(b)}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
        <Pagination
          currentPage={currentPage}
          totalPages={Math.ceil(filteredBatiments.length / 10)}
          totalItems={filteredBatiments.length}
          onPageChange={setCurrentPage}
        />
      </div>

      {error ? <div style={{ color: '#b91c1c', fontSize: 13, fontWeight: 500 }}>{error}</div> : null}

      {(mode === 'create' || mode === 'edit') && (
        <BatimentFormModal
          mode={mode}
          initialData={selected}
          etablissements={etablissements}
          onClose={close}
          onSubmit={submit}
          isSubmitting={createM.isPending || updateM.isPending}
        />
      )}
    </div>
  );
}

const backdropStyle = { position: 'fixed', inset: 0, background: 'rgba(17,24,39,0.45)', display: 'grid', placeItems: 'center', zIndex: 99 };
const modalStyle = { width: 'min(500px, 94vw)', background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)' };
const labelStyle = { display: 'grid', gap: 6, fontSize: 13, color: '#374151', fontWeight: 500 };
const inputStyle = { border: '1px solid #d1d5db', borderRadius: 8, padding: '8px 12px', fontSize: 14, outline: 'none', transition: 'border-color 0.15s', color: '#111827' };
const errStyle = { color: '#b91c1c', fontSize: 12, fontWeight: 400 };

const priBtn = { border: 'none', borderRadius: 8, padding: '8px 16px', background: '#7C3AED', color: '#fff', cursor: 'pointer', fontSize: 14, fontWeight: 500, display: 'flex', alignItems: 'center', transition: 'background-color 0.15s' };
const secBtn = { border: '1px solid #d1d5db', borderRadius: 8, padding: '8px 12px', background: '#fff', cursor: 'pointer', fontSize: 14, fontWeight: 500, color: '#374151', display: 'flex', alignItems: 'center', transition: 'background-color 0.15s' };
const deleteBtnStyle = { border: '1px solid #fee2e2', borderRadius: 8, padding: '8px 12px', background: '#fef2f2', cursor: 'pointer', color: '#b91c1c', display: 'flex', alignItems: 'center', transition: 'all 0.15s' };

const thS = { padding: '12px 16px', fontWeight: 600, color: '#4b5563', borderBottom: '1px solid #e5e7eb' };
const tdS = { padding: '14px 16px', verticalAlign: 'middle', color: '#374151' };
