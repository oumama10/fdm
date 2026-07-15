import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Edit2, Landmark, Plus, Save, Trash2, UploadCloud, X } from 'lucide-react';
import toast from 'react-hot-toast';

import {
  updateEtablissementConfig,
  getEtablissements,
  createEtablissement,
  updateEtablissement,
  getBatiments,
  createBatiment,
  updateBatiment,
  deleteBatiment,
  getServices,
  createServiceJson,
  updateServiceJson,
  deleteService,
} from '../../api/users';
import { useEtablissementConfig, ETABLISSEMENT_CONFIG_QUERY_KEY } from '../../hooks/useEtablissementConfig';
import { resolveMediaUrl } from '../../lib/utils';
import defaultLogo from '../../assets/logos_usmba_fmpdf.png';

// ── Section-2 table styles (mirror StructureTab, primary = purple) ─────────
const iconBtn = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  background: 'none', border: 'none', cursor: 'pointer', padding: 6, borderRadius: 8,
  flexShrink: 0, transition: 'all 0.2s',
};
const WORKSPACE_TABLE_STYLE = {
  overflow: 'auto', border: '1px solid rgba(0,0,0,0.05)', borderRadius: 20,
  background: 'rgba(255,255,255,0.6)',
};
const TH = {
  position: 'sticky', top: 0, background: 'rgba(248,250,252,0.9)',
  borderBottom: '1px solid rgba(15,23,42,0.05)', padding: '14px 16px',
  textAlign: 'left', fontSize: 11, fontWeight: 700, color: 'rgba(15,23,42,0.5)',
  textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap',
};
const TD = {
  padding: '14px 16px', verticalAlign: 'middle',
  borderBottom: '1px solid rgba(15,23,42,0.03)',
};
const PRI_BTN = {
  display: 'inline-flex', alignItems: 'center', gap: 7,
  padding: '9px 16px', borderRadius: 12, border: 'none',
  background: '#7C3AED', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer',
  boxShadow: '0 4px 12px rgba(124,58,237,0.18)', transition: 'all 0.2s',
};
const SEC_BTN_H = {
  display: 'inline-flex', alignItems: 'center', gap: 6,
  padding: '9px 16px', borderRadius: 12, border: '1px solid rgba(15,23,42,0.08)',
  background: '#fff', color: '#374151', fontSize: 13, fontWeight: 600, cursor: 'pointer',
  transition: 'all 0.2s',
};

// ── Modal field styles ─────────────────────────────────────────────────────
const modalLabelStyle = { display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, fontWeight: 600, color: '#374151' };
const modalInputStyle = { border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 11px', fontSize: 13, outline: 'none', background: '#fff' };

// ─────────────────────────────────────────────────────────────────────────────
export default function EtablissementConfigPage() {
  const queryClient = useQueryClient();
  const { data: config, isLoading } = useEtablissementConfig();
  const fileInputRef = useRef(null);

  // ── Section 1 state ───────────────────────────────────────────────────────
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [errors, setErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    };
  }, [logoPreview]);

  function handleLogoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (logoPreview) URL.revokeObjectURL(logoPreview);
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  }

  const updateM = useMutation({
    mutationFn: updateEtablissementConfig,
    onSuccess: (res) => {
      queryClient.setQueryData(ETABLISSEMENT_CONFIG_QUERY_KEY, res.data);
      setSuccessMsg('Informations enregistrées avec succès.');
      setLogoFile(null);
      if (logoPreview) URL.revokeObjectURL(logoPreview);
      setLogoPreview(null);
      setTimeout(() => setSuccessMsg(''), 3000);
    },
  });

  async function handleSubmit(e) {
    e.preventDefault();
    setSuccessMsg('');
    setErrors({});

    const formData = new FormData();
    if (logoFile) formData.append('logo', logoFile);

    try {
      await updateM.mutateAsync(formData);
    } catch (err) {
      const d = err?.response?.data;
      if (d && typeof d === 'object') {
        const mapped = {};
        Object.entries(d).forEach(([k, v]) => {
          mapped[k] = Array.isArray(v) ? v[0] : String(v);
        });
        setErrors(mapped);
      } else {
        setErrors({ global: "Erreur lors de l'enregistrement." });
      }
    }
  }

  // ── Section 2 queries ─────────────────────────────────────────────────────
  const etabsQ = useQuery({ queryKey: ['users', 'etablissements'], queryFn: getEtablissements,       staleTime: 300_000 });
  const batsQ  = useQuery({ queryKey: ['users', 'batiments'],      queryFn: () => getBatiments(),    staleTime: 60_000 });
  const svcsQ  = useQuery({ queryKey: ['users', 'services'],       queryFn: () => getServices(),     staleTime: 60_000 });

  const etabs     = useMemo(() => etabsQ.data?.data?.results ?? etabsQ.data?.data ?? [], [etabsQ.data]);
  const batiments = useMemo(() => batsQ.data?.data?.results  ?? batsQ.data?.data  ?? [], [batsQ.data]);
  const services  = useMemo(() => svcsQ.data?.data?.results  ?? svcsQ.data?.data  ?? [], [svcsQ.data]);

  // ── Derived groupings ─────────────────────────────────────────────────────
  const batsByEtab = useMemo(() => {
    const map = {};
    batiments.forEach((b) => {
      const eId = String(b.idEtablissement ?? b.id_etablissement ?? '');
      if (!map[eId]) map[eId] = [];
      map[eId].push(b);
    });
    return map;
  }, [batiments]);

  const svcsByBat = useMemo(() => {
    const map = {};
    services.forEach((s) => {
      const bId = String(s.idBatiment ?? s.id_batiment ?? '');
      if (!map[bId]) map[bId] = [];
      map[bId].push(s);
    });
    return map;
  }, [services]);

  const svcCountByBat = useMemo(() => {
    const counts = {};
    services.forEach((s) => {
      const bId = String(s.idBatiment ?? s.id_batiment ?? '');
      if (bId) counts[bId] = (counts[bId] ?? 0) + 1;
    });
    return counts;
  }, [services]);

  // ── Accordion state ───────────────────────────────────────────────────────
  const [expandedEtabs, setExpandedEtabs] = useState(new Set());
  const [expandedBats,  setExpandedBats]  = useState(new Set());

  function toggleEtab(etabId) {
    setExpandedEtabs((prev) => {
      const next = new Set(prev);
      const key = String(etabId);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  function toggleBat(batId) {
    setExpandedBats((prev) => {
      const next = new Set(prev);
      const key = String(batId);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  // ── Établissement modal state ─────────────────────────────────────────────
  const [etabModal, setEtabModal] = useState({ open: false, mode: 'create', etabId: null, nom: '' });
  const [etabErr,   setEtabErr]   = useState('');

  // ── Bâtiment modal state ──────────────────────────────────────────────────
  const [batModal, setBatModal] = useState(null); // null | { mode:'add'|'edit', etabId, bat? }
  const [batForm,  setBatForm]  = useState({ nom: '' });
  const [batErr,   setBatErr]   = useState('');
  const [batDel,   setBatDel]   = useState(null);

  // ── Service modal state ───────────────────────────────────────────────────
  const [svcModal, setSvcModal] = useState(null); // null | { mode:'add'|'edit', batId, etabId, svc? }
  const [svcForm,  setSvcForm]  = useState({ nomService: '' });
  const [svcErr,   setSvcErr]   = useState('');
  const [svcDel,   setSvcDel]   = useState(null);

  // ── Mutations ─────────────────────────────────────────────────────────────
  const inv = (key) => queryClient.invalidateQueries({ queryKey: key });

  const createBatM = useMutation({
    mutationFn: createBatiment,
    onSuccess: () => { inv(['users', 'batiments']); setBatModal(null); setBatErr(''); },
    onError:   () => setBatErr('Erreur lors de la création.'),
  });
  const updateBatM = useMutation({
    mutationFn: ({ id, data }) => updateBatiment(id, data),
    onSuccess: () => { inv(['users', 'batiments']); setBatModal(null); setBatErr(''); },
    onError:   () => setBatErr('Erreur lors de la mise à jour.'),
  });
  const deleteBatM = useMutation({
    mutationFn: deleteBatiment,
    onSuccess: (_, deletedId) => {
      inv(['users', 'batiments']);
      inv(['users', 'services']);
      setBatDel(null);
      setExpandedBats((prev) => { const next = new Set(prev); next.delete(String(deletedId)); return next; });
      toast.success('Bâtiment supprimé avec succès.');
    },
    onError: (err) => {
      toast.error(err?.response?.data?.detail ?? 'Erreur lors de la suppression du bâtiment.');
      setBatDel(null);
    },
  });

  const createSvcM = useMutation({
    mutationFn: createServiceJson,
    onSuccess: () => { inv(['users', 'services']); setSvcModal(null); setSvcErr(''); },
    onError:   () => setSvcErr('Erreur lors de la création.'),
  });
  const updateSvcM = useMutation({
    mutationFn: ({ id, data }) => updateServiceJson(id, data),
    onSuccess: () => { inv(['users', 'services']); setSvcModal(null); setSvcErr(''); },
    onError:   () => setSvcErr('Erreur lors de la mise à jour.'),
  });
  const deleteSvcM = useMutation({
    mutationFn: deleteService,
    onSuccess: () => { inv(['users', 'services']); setSvcDel(null); toast.success('Service supprimé avec succès.'); },
    onError: (err) => {
      toast.error(err?.response?.data?.detail ?? 'Erreur lors de la suppression du service.');
      setSvcDel(null);
    },
  });

  const createEtabM = useMutation({
    mutationFn: createEtablissement,
    onSuccess: () => { inv(['users', 'etablissements']); setEtabModal({ open: false, mode: 'create', etabId: null, nom: '' }); setEtabErr(''); },
    onError:   () => setEtabErr('Erreur lors de la création.'),
  });
  const updateEtabM = useMutation({
    mutationFn: ({ id, data }) => updateEtablissement(id, data),
    onSuccess: () => { inv(['users', 'etablissements']); setEtabModal({ open: false, mode: 'create', etabId: null, nom: '' }); setEtabErr(''); },
    onError:   () => setEtabErr('Erreur lors de la mise à jour.'),
  });

  function submitEtab() {
    if (!etabModal.nom.trim()) { setEtabErr("Le nom de l'établissement est requis."); return; }
    if (etabModal.mode === 'create') {
      createEtabM.mutate({ nom: etabModal.nom.trim() });
    } else {
      updateEtabM.mutate({ id: etabModal.etabId, data: { nom: etabModal.nom.trim() } });
    }
  }

  // ── Modal open helpers ────────────────────────────────────────────────────
  function openBatAdd(etabId) {
    setBatForm({ nom: '' });
    setBatErr('');
    setBatModal({ mode: 'add', etabId });
  }

  function openBatEdit(bat, etabId) {
    setBatForm({ nom: bat.nom ?? '' });
    setBatErr('');
    setBatModal({ mode: 'edit', etabId, bat });
  }

  function submitBat() {
    if (!batForm.nom.trim()) { setBatErr('Le nom est requis.'); return; }
    const payload = { nom: batForm.nom.trim(), id_etablissement: Number(batModal.etabId) };
    if (batModal.mode === 'add') {
      createBatM.mutate(payload);
    } else {
      const id = batModal.bat.idBatiment ?? batModal.bat.id_batiment;
      updateBatM.mutate({ id, data: payload });
    }
  }

  function openSvcAdd(batId, etabId) {
    setSvcForm({ nomService: '' });
    setSvcErr('');
    setSvcModal({ mode: 'add', batId, etabId });
  }

  function openSvcEdit(svc, batId, etabId) {
    setSvcForm({ nomService: svc.nomService ?? svc.nom_service ?? '' });
    setSvcErr('');
    setSvcModal({ mode: 'edit', batId, etabId, svc });
  }

  function submitSvc() {
    if (!svcForm.nomService.trim()) { setSvcErr('Le nom du service est requis.'); return; }
    if (svcModal.mode === 'add') {
      createSvcM.mutate({
        nom_service:  svcForm.nomService.trim(),
        type_service: 'administratif',
        id_batiment:  svcModal.batId != null ? Number(svcModal.batId) : null,
      });
    } else {
      const id = svcModal.svc.idService ?? svcModal.svc.id_service;
      updateSvcM.mutate({ id, data: { nom_service: svcForm.nomService.trim() } });
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────
  if (isLoading) {
    return <div style={{ padding: 24, textAlign: 'center', color: '#6b7280' }}>Chargement des informations...</div>;
  }

  const displayedLogo = logoPreview || resolveMediaUrl(config?.logo) || defaultLogo;

  // Modal shared styles
  const overlay  = { position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(4px)', display: 'grid', placeItems: 'center', padding: 16 };
  const panel    = { width: 'min(440px, 96vw)', background: 'rgba(255,255,255,0.97)', borderRadius: 20, border: '1px solid rgba(255,255,255,0.70)', boxShadow: '0 24px 64px rgba(15,23,42,0.15)', backdropFilter: 'blur(12px)', padding: 24 };
  const mHead    = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 };
  const mTitle   = { fontSize: 16, fontWeight: 800, color: '#0f172a' };
  const errBox   = { marginBottom: 12, color: '#dc2626', fontSize: 12, background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '8px 12px' };
  const mFooter  = { display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 };
  const closeBtn = { ...iconBtn, width: 32, height: 32, borderRadius: 8, border: '1px solid #e2e8f0' };

  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 900 }}>

      {/* ══ SECTION 1 — Configuration ══════════════════════════════════════ */}
      <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 10 }}>
        <Landmark size={24} /> Informations d'Établissement
      </h1>

      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem', padding: '0.75rem 1rem', margin: '0 auto 0.5rem' }}>
        <img
          src={displayedLogo}
          alt="Logo"
          style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover', border: '2px solid #e5e7eb' }}
        />
        <input ref={fileInputRef} type="file" accept="image/*" onChange={handleLogoChange} style={{ display: 'none' }} />
        <button type="button" onClick={() => fileInputRef.current?.click()} style={secBtn}>
          <UploadCloud size={14} style={{ marginRight: 6 }} /> Changer le logo
        </button>
        <button type="button" onClick={handleSubmit} style={priBtn} disabled={updateM.isPending}>
          <Save size={14} style={{ marginRight: 6 }} />
          {updateM.isPending ? 'Enregistrement...' : 'Enregistrer'}
        </button>
      </div>

      {/* ══ SECTION 2 — 3-level accordion ══════════════════════════════════ */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
        <button
          type="button"
          onClick={() => setEtabModal({ open: true, mode: 'create', etabId: null, nom: '' })}
          style={PRI_BTN}
        >
          <Plus size={14} /> Ajouter un établissement
        </button>
      </div>
      <div style={WORKSPACE_TABLE_STYLE}>
        <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, fontSize: 13 }}>
          <thead>
            <tr>
              {['', 'Nom', 'Bâtiments', 'Services', 'Actions'].map((h) => (
                <th key={h} style={TH}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {etabsQ.isLoading ? (
              <tr><td colSpan={5} style={{ padding: 32, textAlign: 'center', color: '#94a3b8' }}>Chargement…</td></tr>
            ) : etabs.length === 0 ? (
              <tr><td colSpan={5} style={{ padding: 32, textAlign: 'center', color: '#94a3b8' }}>Aucun établissement.</td></tr>
            ) : etabs.map((etab) => {
              const etabId    = etab.idEtablissement ?? etab.id_etablissement;
              const etabKey   = String(etabId);
              const isEtabExp = expandedEtabs.has(etabKey);
              const etabBats  = batsByEtab[etabKey] ?? [];
              const totalSvcs = etabBats.reduce(
                (acc, b) => acc + (svcCountByBat[String(b.idBatiment ?? b.id_batiment)] ?? 0),
                0,
              );

              return (
                <Fragment key={etabKey}>
                  {/* ── Level 1: Établissement row ─────────────────────── */}
                  <tr
                    onClick={() => toggleEtab(etabId)}
                    style={{ background: isEtabExp ? '#f0f6ff' : '#fff', cursor: 'pointer' }}
                  >
                    <td style={{ ...TD, width: 40 }}>
                      <ChevronDown
                        size={16}
                        color="#64748b"
                        style={{ display: 'block', transform: isEtabExp ? 'rotate(0deg)' : 'rotate(-90deg)', transition: 'transform 0.15s' }}
                      />
                    </td>
                    <td style={{ ...TD, fontWeight: 800, color: '#0C447C', fontSize: 14 }}>{etab.nom}</td>
                    <td style={TD}>
                      <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: 999, background: 'rgba(124,58,237,0.08)', color: '#7C3AED', fontSize: 11, fontWeight: 700, border: '1px solid rgba(124,58,237,0.12)' }}>
                        {etabBats.length} bâtiment{etabBats.length !== 1 ? 's' : ''}
                      </span>
                    </td>
                    <td style={TD}>
                      <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: 999, background: 'rgba(16,185,129,0.08)', color: '#059669', fontSize: 11, fontWeight: 700, border: '1px solid rgba(16,185,129,0.12)' }}>
                        {totalSvcs} service{totalSvcs !== 1 ? 's' : ''}
                      </span>
                    </td>
                    <td style={{ ...TD, whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        title="Modifier"
                        onClick={() => setEtabModal({ open: true, mode: 'edit', etabId: etab.idEtablissement ?? etab.id_etablissement, nom: etab.nom ?? '' })}
                        style={iconBtn}
                      >
                        <Edit2 size={14} color="#64748b" />
                      </button>
                    </td>
                  </tr>

                  {/* ── Level 1 expanded: bâtiments ────────────────────── */}
                  {isEtabExp && (
                    <tr key={`${etabKey}-exp`}>
                      <td colSpan={5} style={{ padding: '0 12px 14px 32px' }}>
                        <div style={{ background: '#f8fbff', border: '1px solid #dbe8f5', borderRadius: 16, padding: 14 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: '#7C3AED' }}>
                              Bâtiments — {etab.nom}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); openBatAdd(etabId); }}
                              style={{ ...PRI_BTN, padding: '7px 12px', fontSize: 12 }}
                            >
                              <Plus size={13} /> Ajouter un bâtiment
                            </button>
                          </div>

                          {batsQ.isLoading ? (
                            <p style={{ color: '#94a3b8', fontSize: 12 }}>Chargement…</p>
                          ) : etabBats.length === 0 ? (
                            <p style={{ color: '#94a3b8', fontSize: 12, textAlign: 'center', padding: '12px 0' }}>
                              Aucun bâtiment pour cet établissement.
                            </p>
                          ) : (
                            <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, fontSize: 12 }}>
                              <thead>
                                <tr>
                                  {['', 'Nom du bâtiment', 'Services', 'Actions'].map((h) => (
                                    <th key={h} style={{ ...TH, fontSize: 11, background: '#eef4fb' }}>{h}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {etabBats.map((bat) => {
                                  const batId    = bat.idBatiment ?? bat.id_batiment;
                                  const batKey   = String(batId);
                                  const isBatExp = expandedBats.has(batKey);
                                  const svcCount = svcCountByBat[batKey] ?? 0;
                                  const batSvcs  = svcsByBat[batKey] ?? [];

                                  return (
                                    <Fragment key={batKey}>
                                      {/* ── Level 2: Bâtiment row ──── */}
                                      <tr
                                        onClick={() => toggleBat(batId)}
                                        style={{ background: isBatExp ? '#e8f0fb' : 'transparent', cursor: 'pointer', borderBottom: '1px solid #e8eff8' }}
                                      >
                                        <td style={{ ...TD, width: 32, padding: '10px 8px' }}>
                                          <ChevronDown
                                            size={13}
                                            color="#64748b"
                                            style={{ display: 'block', transform: isBatExp ? 'rotate(0deg)' : 'rotate(-90deg)', transition: 'transform 0.15s' }}
                                          />
                                        </td>
                                        <td style={{ ...TD, fontWeight: 700, color: '#0f172a', padding: '10px 8px' }}>{bat.nom}</td>
                                        <td style={{ ...TD, padding: '10px 8px' }}>
                                          <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 999, background: 'rgba(99,102,241,0.08)', color: '#6366F1', fontSize: 10, fontWeight: 700 }}>
                                            {svcCount}
                                          </span>
                                        </td>
                                        <td style={{ ...TD, padding: '10px 8px', whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                                          {batDel === batId ? (
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                              <span style={{ fontSize: 11, color: '#374151' }}>Supprimer&nbsp;?</span>
                                              <button type="button" onClick={() => deleteBatM.mutate(batId)} disabled={deleteBatM.isPending} style={{ ...iconBtn, fontSize: 11, fontWeight: 700, color: '#dc2626', padding: '2px 6px' }}>Oui</button>
                                              <button type="button" onClick={() => setBatDel(null)} style={{ ...iconBtn, fontSize: 11, color: '#64748b', padding: '2px 6px' }}>Non</button>
                                            </span>
                                          ) : (
                                            <div style={{ display: 'inline-flex', gap: 4 }}>
                                              <button type="button" title="Modifier" onClick={() => openBatEdit(bat, etabId)} style={iconBtn}><Edit2 size={13} color="#64748b" /></button>
                                              <button type="button" title="Supprimer" onClick={() => setBatDel(batId)} style={iconBtn}><Trash2 size={13} color="#ef4444" /></button>
                                            </div>
                                          )}
                                        </td>
                                      </tr>

                                      {/* ── Level 2 expanded: services ── */}
                                      {isBatExp && (
                                        <tr key={`${batKey}-exp`}>
                                          <td colSpan={4} style={{ padding: '0 8px 10px 24px' }}>
                                            <div style={{ background: '#f0f4fb', border: '1px solid #ccdaf5', borderRadius: 12, padding: 12 }}>
                                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
                                                <span style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>
                                                  Services — {bat.nom}
                                                </span>
                                                <button
                                                  type="button"
                                                  onClick={(e) => { e.stopPropagation(); openSvcAdd(batId, etabId); }}
                                                  style={{ ...PRI_BTN, padding: '6px 10px', fontSize: 11 }}
                                                >
                                                  <Plus size={12} /> Ajouter un service
                                                </button>
                                              </div>

                                              {svcsQ.isLoading ? (
                                                <p style={{ color: '#94a3b8', fontSize: 11 }}>Chargement…</p>
                                              ) : batSvcs.length === 0 ? (
                                                <p style={{ color: '#94a3b8', fontSize: 11, textAlign: 'center', padding: '8px 0' }}>Aucun service pour ce bâtiment.</p>
                                              ) : (
                                                <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, fontSize: 11 }}>
                                                  <thead>
                                                    <tr>
                                                      {['Nom du service', 'Type', 'Actions'].map((h) => (
                                                        <th key={h} style={{ ...TH, fontSize: 10, background: '#e4edf8' }}>{h}</th>
                                                      ))}
                                                    </tr>
                                                  </thead>
                                                  <tbody>
                                                    {batSvcs.map((svc) => {
                                                      const svcId = svc.idService ?? svc.id_service;
                                                      return (
                                                        <tr key={svcId} style={{ borderBottom: '1px solid #dbe8f5' }}>
                                                          <td style={{ ...TD, padding: '8px 10px' }}>{svc.nomService ?? svc.nom_service}</td>
                                                          <td style={{ ...TD, padding: '8px 10px' }}>
                                                            <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 999, background: 'rgba(124,58,237,0.08)', color: '#7C3AED', fontSize: 10, fontWeight: 700 }}>
                                                              {svc.typeService ?? svc.type_service ?? 'administratif'}
                                                            </span>
                                                          </td>
                                                          <td style={{ ...TD, padding: '8px 10px', whiteSpace: 'nowrap' }}>
                                                            {svcDel === svcId ? (
                                                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                                                <span style={{ fontSize: 10, color: '#374151' }}>Supprimer&nbsp;?</span>
                                                                <button type="button" onClick={() => deleteSvcM.mutate(svcId)} disabled={deleteSvcM.isPending} style={{ ...iconBtn, fontSize: 10, fontWeight: 700, color: '#dc2626', padding: '2px 5px' }}>Oui</button>
                                                                <button type="button" onClick={() => setSvcDel(null)} style={{ ...iconBtn, fontSize: 10, color: '#64748b', padding: '2px 5px' }}>Non</button>
                                                              </span>
                                                            ) : (
                                                              <div style={{ display: 'inline-flex', gap: 4 }}>
                                                                <button type="button" title="Modifier" onClick={() => openSvcEdit(svc, batId, etabId)} style={iconBtn}><Edit2 size={12} color="#64748b" /></button>
                                                                <button type="button" title="Supprimer" onClick={() => setSvcDel(svcId)} style={iconBtn}><Trash2 size={12} color="#ef4444" /></button>
                                                              </div>
                                                            )}
                                                          </td>
                                                        </tr>
                                                      );
                                                    })}
                                                  </tbody>
                                                </table>
                                              )}
                                            </div>
                                          </td>
                                        </tr>
                                      )}
                                    </Fragment>
                                  );
                                })}
                              </tbody>
                            </table>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ══ MODAL: Établissement ══════════════════════════════════════════ */}
      {etabModal.open && (
        <div style={overlay} onClick={() => setEtabModal({ open: false, mode: 'create', etabId: null, nom: '' })}>
          <div style={panel} onClick={(e) => e.stopPropagation()}>
            <div style={mHead}>
              <span style={mTitle}>{etabModal.mode === 'create' ? 'Nouvel établissement' : "Modifier l'établissement"}</span>
              <button type="button" onClick={() => setEtabModal({ open: false, mode: 'create', etabId: null, nom: '' })} style={closeBtn}><X size={15} color="#475569" /></button>
            </div>
            {etabErr && <div style={errBox}>{etabErr}</div>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <label style={modalLabelStyle}>
                Nom de l'établissement *
                <input
                  value={etabModal.nom}
                  onChange={(e) => setEtabModal((m) => ({ ...m, nom: e.target.value }))}
                  style={modalInputStyle}
                  placeholder="ex : CHU Ibn Sina"
                  autoFocus
                />
              </label>
            </div>
            <div style={mFooter}>
              <button type="button" onClick={() => setEtabModal({ open: false, mode: 'create', etabId: null, nom: '' })} style={SEC_BTN_H}>Annuler</button>
              <button
                type="button"
                onClick={submitEtab}
                disabled={createEtabM.isPending || updateEtabM.isPending}
                style={{ ...PRI_BTN, opacity: (createEtabM.isPending || updateEtabM.isPending) ? 0.7 : 1 }}
              >
                {(createEtabM.isPending || updateEtabM.isPending) ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══ MODAL: Bâtiment ════════════════════════════════════════════════ */}
      {batModal && (
        <div style={overlay} onClick={() => setBatModal(null)}>
          <div style={panel} onClick={(e) => e.stopPropagation()}>
            <div style={mHead}>
              <span style={mTitle}>{batModal.mode === 'add' ? 'Ajouter un bâtiment' : 'Modifier le bâtiment'}</span>
              <button type="button" onClick={() => setBatModal(null)} style={closeBtn}><X size={15} color="#475569" /></button>
            </div>
            {batErr && <div style={errBox}>{batErr}</div>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <label style={modalLabelStyle}>
                Établissement
                <div style={{ ...modalInputStyle, background: '#f8fafc', color: '#64748b', cursor: 'default' }}>
                  {etabs.find((e) => String(e.idEtablissement ?? e.id_etablissement) === String(batModal.etabId))?.nom ?? '—'}
                </div>
              </label>
              <label style={modalLabelStyle}>
                Nom du bâtiment *
                <input
                  value={batForm.nom}
                  onChange={(e) => setBatForm((f) => ({ ...f, nom: e.target.value }))}
                  style={modalInputStyle}
                  placeholder="ex : Bloc A"
                  autoFocus
                />
              </label>
            </div>
            <div style={mFooter}>
              <button type="button" onClick={() => setBatModal(null)} style={SEC_BTN_H}>Annuler</button>
              <button
                type="button"
                onClick={submitBat}
                disabled={createBatM.isPending || updateBatM.isPending}
                style={{ ...PRI_BTN, opacity: (createBatM.isPending || updateBatM.isPending) ? 0.7 : 1 }}
              >
                {(createBatM.isPending || updateBatM.isPending) ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══ MODAL: Service ═════════════════════════════════════════════════ */}
      {svcModal && (
        <div style={overlay} onClick={() => setSvcModal(null)}>
          <div style={panel} onClick={(e) => e.stopPropagation()}>
            <div style={mHead}>
              <span style={mTitle}>{svcModal.mode === 'add' ? 'Ajouter un service' : 'Modifier le service'}</span>
              <button type="button" onClick={() => setSvcModal(null)} style={closeBtn}><X size={15} color="#475569" /></button>
            </div>
            {svcErr && <div style={errBox}>{svcErr}</div>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <label style={modalLabelStyle}>
                Bâtiment
                <div style={{ ...modalInputStyle, background: '#f8fafc', color: '#64748b', cursor: 'default' }}>
                  {batiments.find((b) => String(b.idBatiment ?? b.id_batiment) === String(svcModal.batId))?.nom ?? '—'}
                </div>
              </label>
              <label style={modalLabelStyle}>
                Nom du service *
                <input
                  value={svcForm.nomService}
                  onChange={(e) => setSvcForm((f) => ({ ...f, nomService: e.target.value }))}
                  style={modalInputStyle}
                  placeholder="ex : Cardiologie"
                  autoFocus
                />
              </label>
            </div>
            <div style={mFooter}>
              <button type="button" onClick={() => setSvcModal(null)} style={SEC_BTN_H}>Annuler</button>
              <button
                type="button"
                onClick={submitSvc}
                disabled={createSvcM.isPending || updateSvcM.isPending}
                style={{ ...PRI_BTN, opacity: (createSvcM.isPending || updateSvcM.isPending) ? 0.7 : 1 }}
              >
                {(createSvcM.isPending || updateSvcM.isPending) ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Section 1 styles (unchanged from original) ────────────────────────────
const labelStyle = { display: 'grid', gap: 6, fontSize: 13, color: '#374151', fontWeight: 500 };
const inputStyle = { border: '1px solid #d1d5db', borderRadius: 8, padding: '8px 12px', fontSize: 14, outline: 'none', color: '#111827' };
const errStyle   = { color: '#b91c1c', fontSize: 12, fontWeight: 400 };
const priBtn     = { border: 'none', borderRadius: 8, padding: '8px 16px', background: '#7C3AED', color: '#fff', cursor: 'pointer', fontSize: 14, fontWeight: 500, display: 'flex', alignItems: 'center' };
const secBtn     = { border: '1px solid #d1d5db', borderRadius: 8, padding: '8px 12px', background: '#fff', cursor: 'pointer', fontSize: 14, fontWeight: 500, color: '#374151', display: 'flex', alignItems: 'center' };
