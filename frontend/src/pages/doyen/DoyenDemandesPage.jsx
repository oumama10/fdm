import { useMemo, useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Pagination from '../../components/ui/Pagination';
import { getDemandes } from '../../api/requests';

const T = {
  blue:      '#0C447C',
  lightBlue: '#1a7abf',
  green:     '#16a34a',
  red:       '#dc2626',
  orange:    '#f97316',
  textDark:  '#0f172a',
  textMid:   '#374151',
  textMuted: '#64748b',
  border:    '#e2e8f0',
  bgWhite:   '#ffffff',
  bgSubtle:  '#f8fafc',
  radius:    12,
  radiusSm:  8,
};

const ACTIVE = ['en_cours', 'en_instance'];

function g(d, snake, camel) {
  return d[camel] !== undefined ? d[camel] : d[snake];
}

const _id     = (d) => g(d, 'id_demande', 'idDemande');
const _date   = (d) => g(d, 'date_demande', 'dateDemande');
const _svcNom = (d) => d.service?.nomService ?? d.service?.nom_service ?? '—';
const _envoye = (d) => g(d, 'envoye_au_doyen', 'envoyeAuDoyen') ?? false;
const _dec    = (d) => g(d, 'doyen_decision', 'doyenDecision') ?? null;

const URGENCE_BADGE = {
  normal: { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1', label: 'Normal' },
  moyen:  { bg: '#fef3c7', color: '#92400e', border: '#fcd34d', label: 'Moyen' },
  urgent: { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5', label: 'Urgent' },
};
const STATUT_BADGE = {
  en_cours:    { bg: '#dbeafe', color: '#1e3a8a', border: '#93c5fd', label: 'En cours' },
  traite:      { bg: '#bbf7d0', color: '#14532d', border: '#86efac', label: 'Traité' },
  en_instance: { bg: '#fff7ed', color: '#c2410c', border: '#fed7aa', label: 'En instance' },
  refuse:      { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5', label: 'Refusé' },
};

function Chip({ map, value }) {
  const s = map[value] || { bg: '#f1f5f9', color: '#6b7280', border: '#e5e7eb', label: value };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center',
      padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600,
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
    }}>
      {s.label}
    </span>
  );
}

function AvisChip({ decision, statut }) {
  if (decision) {
    const isApp = decision.decision === 'approuve';
    return (
      <span style={{
        display: 'inline-flex', alignItems: 'center',
        padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600,
        background: isApp ? '#bbf7d0' : '#fee2e2',
        color: isApp ? '#14532d' : '#991b1b',
        border: `1px solid ${isApp ? '#86efac' : '#fca5a5'}`,
      }}>
        {isApp ? 'Approuvé' : 'Rejeté'}
      </span>
    );
  }
  if (!ACTIVE.includes(statut)) {
    return <span style={{ fontSize: 12, color: T.textMuted }}>—</span>;
  }
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center',
      padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600,
      background: '#f1f5f9', color: '#6b7280', border: '1px solid #e5e7eb',
    }}>
      En attente
    </span>
  );
}

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

const PAGE_SIZE = 10;

export default function DoyenDemandesPage() {
  const navigate      = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'toutes' ? 'toutes' : 'signalees';

  const [currentPage, setCurrentPage] = useState(1);
  useEffect(() => setCurrentPage(1), [tab]);

  const { data, isLoading } = useQuery({
    queryKey: ['demandes', 'list'],
    queryFn: getDemandes,
    staleTime: 30000,
  });

  const allRows = useMemo(() => {
    const raw = data?.data?.results ?? data?.data ?? [];
    return [...raw].sort((a, b) => new Date(_date(b) ?? 0) - new Date(_date(a) ?? 0));
  }, [data]);

  const rows = useMemo(() => {
    if (tab === 'signalees') return allRows.filter((d) => _envoye(d));
    return allRows;
  }, [allRows, tab]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const paginated  = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function switchTab(t) {
    setParams({ tab: t });
    setCurrentPage(1);
  }

  const tabBtn = (t, label) => (
    <button
      type="button"
      onClick={() => switchTab(t)}
      style={{
        padding: '9px 20px', fontSize: 14, fontWeight: 600,
        border: 'none', cursor: 'pointer',
        borderBottom: tab === t ? `2px solid ${T.lightBlue}` : '2px solid transparent',
        background: 'transparent',
        color: tab === t ? T.lightBlue : T.textMuted,
      }}
    >
      {label}
    </button>
  );

  return (
    <div style={{ display: 'grid', gap: 16 }}>

      {/* Header */}
      <div style={{ background: T.bgWhite, border: `1px solid ${T.border}`, borderRadius: T.radius, padding: '20px 24px 0' }}>
        <h2 style={{ margin: '0 0 16px', fontSize: 20, fontWeight: 700, color: T.blue }}>
          Demandes
        </h2>
        <div style={{ display: 'flex', gap: 0, borderBottom: `1px solid ${T.border}` }}>
          {tabBtn('signalees', '⚠ Signalées par le gestionnaire')}
          {tabBtn('toutes', 'Toutes les demandes')}
        </div>
      </div>

      {/* Table */}
      <div style={{ background: T.bgWhite, border: `1px solid ${T.border}`, borderRadius: T.radius, overflow: 'hidden' }}>
        <div style={{ padding: '12px 20px', borderBottom: `1px solid ${T.border}`, fontSize: 13, color: T.textMuted }}>
          {isLoading ? 'Chargement…' : `${rows.length} demande${rows.length !== 1 ? 's' : ''}`}
        </div>

        {!isLoading && rows.length === 0 ? (
          <div style={{ padding: '40px 24px', color: T.textMuted, fontSize: 14, textAlign: 'center' }}>
            {tab === 'signalees'
              ? 'Aucune demande signalée pour le moment.'
              : 'Aucune demande.'}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: T.bgSubtle }}>
                  {['N° Demande', 'Date', 'Service', 'Urgence', 'Statut', 'Avis Doyen', '', 'Action'].map((h) => (
                    <th key={h} style={{
                      padding: '10px 16px', fontSize: 12, fontWeight: 600,
                      color: T.textMuted, textAlign: 'left',
                      borderBottom: `1px solid ${T.border}`, whiteSpace: 'nowrap',
                    }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paginated.map((d, i) => {
                  const envoye = _envoye(d);
                  const dec    = _dec(d);
                  const rowBg  = envoye ? '#fff7ed' : T.bgWhite;
                  const leftBorder = envoye ? `4px solid ${T.orange}` : 'none';
                  return (
                    <tr key={_id(d)} style={{
                      background: rowBg,
                      borderTop: i > 0 ? `1px solid ${T.border}` : 'none',
                      borderLeft: leftBorder,
                    }}>
                      <td style={{ padding: '12px 16px', fontWeight: 700, color: T.blue, fontFamily: 'monospace' }}>
                        {d.numero ?? `DEM-${String(_id(d)).padStart(4, '0')}`}
                      </td>
                      <td style={{ padding: '12px 16px', color: T.textMid }}>{fmtDate(_date(d))}</td>
                      <td style={{ padding: '12px 16px', color: T.textMid }}>{_svcNom(d)}</td>
                      <td style={{ padding: '12px 16px' }}>
                        <Chip map={URGENCE_BADGE} value={d.urgence} />
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <Chip map={STATUT_BADGE} value={d.statut} />
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <AvisChip decision={dec} statut={d.statut} />
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        {envoye && (
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            padding: '3px 8px', borderRadius: 999, fontSize: 11, fontWeight: 600,
                            background: '#fff3e0', color: '#c2410c', border: '1px solid #fed7aa',
                            whiteSpace: 'nowrap',
                          }}>
                            📨 Transmis
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <button
                          type="button"
                          onClick={() => navigate(`/doyen/demandes/${_id(d)}`)}
                          style={{
                            padding: '6px 16px', borderRadius: T.radiusSm,
                            border: `1px solid ${T.border}`, background: T.bgWhite,
                            color: T.lightBlue, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                          }}
                        >
                          Voir →
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
      )}
    </div>
  );
}
