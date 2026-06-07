import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ currentPage, totalPages, totalItems, itemsPerPage = 10, onPageChange }) {
  if (totalPages <= 1) return null;

  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  // Generate page numbers to show
  const getPageNumbers = () => {
    const pages = [];
    const maxVisible = 5;
    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push('...');
      
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
      
      if (currentPage < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  };

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '12px 16px',
      background: '#fff',
      borderTop: '1px solid #e2e8f0',
      borderBottomLeftRadius: 12,
      borderBottomRightRadius: 12,
    }}>
      <div style={{ fontSize: 13, color: '#64748b' }}>
        Affichage de <span style={{ fontWeight: 600, color: '#0f172a' }}>{startItem}</span> à <span style={{ fontWeight: 600, color: '#0f172a' }}>{endItem}</span> sur <span style={{ fontWeight: 600, color: '#0f172a' }}>{totalItems}</span> éléments
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button
          onClick={() => currentPage > 1 && onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: 32,
            padding: '0 8px',
            borderRadius: 6,
            border: '1px solid #e2e8f0',
            background: currentPage === 1 ? '#f8fafc' : '#fff',
            color: currentPage === 1 ? '#94a3b8' : '#334155',
            cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
            fontSize: 13,
            fontWeight: 500,
            transition: 'all 0.1s',
          }}
        >
          <ChevronLeft size={16} />
        </button>

        {getPageNumbers().map((p, idx) => {
          if (p === '...') {
            return (
              <span key={`dots-${idx}`} style={{ padding: '0 8px', fontSize: 13, color: '#94a3b8' }}>
                ...
              </span>
            );
          }
          const isCurrent = p === currentPage;
          return (
            <button
              key={p}
              onClick={() => onPageChange(p)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: 32,
                minWidth: 32,
                borderRadius: 6,
                border: isCurrent ? '1px solid #0C447C' : '1px solid #e2e8f0',
                background: isCurrent ? '#0C447C' : '#fff',
                color: isCurrent ? '#fff' : '#334155',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600,
                transition: 'all 0.1s',
              }}
            >
              {p}
            </button>
          );
        })}

        <button
          onClick={() => currentPage < totalPages && onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: 32,
            padding: '0 8px',
            borderRadius: 6,
            border: '1px solid #e2e8f0',
            background: currentPage === totalPages ? '#f8fafc' : '#fff',
            color: currentPage === totalPages ? '#94a3b8' : '#334155',
            cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
            fontSize: 13,
            fontWeight: 500,
            transition: 'all 0.1s',
          }}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
