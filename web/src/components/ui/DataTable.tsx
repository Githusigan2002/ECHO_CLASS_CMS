import React, { useState, useMemo } from 'react';
import { EmptyState } from './EmptyState';
import { TableSkeleton } from './SkeletonLoader';
import { IconSearch } from '../common/Icons';

export interface ColumnDef<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  sortable?: boolean;
  width?: string | number;
}

interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  keyExtractor: (row: T) => string;
  title?: string;
  subtitle?: string;
  searchPlaceholder?: string;
  isLoading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  onRowClick?: (row: T) => void;
  bulkActions?: {
    label: string;
    action: (selectedIds: string[]) => void;
    variant?: 'danger' | 'primary' | 'secondary';
  }[];
  headerActions?: React.ReactNode;
}

export function DataTable<T extends object>({
  columns,
  data,
  keyExtractor,
  title,
  subtitle,
  searchPlaceholder = 'Search records...',
  isLoading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'There are no items matching your criteria.',
  emptyActionLabel,
  onEmptyAction,
  onRowClick,
  bulkActions = [],
  headerActions,
}: DataTableProps<T>) {
  const [search, setSearch]               = useState('');
  const [sortKey, setSortKey]             = useState<string | null>(null);
  const [sortDir, setSortDir]             = useState<'asc' | 'desc'>('asc');
  const [selectedIds, setSelectedIds]     = useState<string[]>([]);
  const [pageSize, setPageSize]           = useState<number>(10);
  const [currentPage, setCurrentPage]     = useState<number>(1);

  // Filter & Search
  const filteredData = useMemo(() => {
    if (!search.trim()) return data;
    const term = search.toLowerCase();
    return data.filter(row =>
      Object.values(row).some(val =>
        val !== null && val !== undefined && String(val).toLowerCase().includes(term)
      )
    );
  }, [data, search]);

  // Sort
  const sortedData = useMemo(() => {
    if (!sortKey) return filteredData;
    return [...filteredData].sort((a, b) => {
      const valA = (a as Record<string, unknown>)[sortKey];
      const valB = (b as Record<string, unknown>)[sortKey];
      if (valA === valB) return 0;
      if (valA === null || valA === undefined) return 1;
      if (valB === null || valB === undefined) return -1;
      const comp = String(valA).localeCompare(String(valB), undefined, { numeric: true });
      return sortDir === 'asc' ? comp : -comp;
    });
  }, [filteredData, sortKey, sortDir]);

  // Pagination
  const totalPages = Math.ceil(sortedData.length / pageSize) || 1;
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  // Selection
  const allSelected = paginatedData.length > 0 && paginatedData.every(r => selectedIds.includes(keyExtractor(r)));

  const toggleSelectAll = () => {
    if (allSelected) {
      const pageKeys = paginatedData.map(keyExtractor);
      setSelectedIds(prev => prev.filter(k => !pageKeys.includes(k)));
    } else {
      const pageKeys = paginatedData.map(keyExtractor);
      setSelectedIds(prev => Array.from(new Set([...prev, ...pageKeys])));
    }
  };

  const toggleSelectRow = (key: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const handleSort = (key: string, sortable?: boolean) => {
    if (!sortable) return;
    if (sortKey === key) {
      if (sortDir === 'asc') setSortDir('desc');
      else setSortKey(null);
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  if (isLoading) {
    return <TableSkeleton rows={pageSize} columns={columns.length} />;
  }

  return (
    <div style={{ background: '#ffffff', borderRadius: 18, border: '1px solid #eef0f6', boxShadow: '0 4px 20px rgba(100,110,140,0.03)', overflow: 'hidden' }}>
      {/* Table Header & Toolbar */}
      <div style={{ padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f3f9', flexWrap: 'wrap', gap: 16 }}>
        <div>
          {title && <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.1rem', color: '#334155' }}>{title}</div>}
          {subtitle && <div style={{ fontSize: '0.78rem', color: '#334155', marginTop: 2 }}>{subtitle}</div>}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* Search Input */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            background: '#f1f3f9', borderRadius: 24, padding: '7px 14px', width: 260,
          }}>
            <IconSearch size={14} />
            <input
              type="text"
              value={search}
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
              placeholder={searchPlaceholder}
              style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '0.82rem', color: '#334155', width: '100%', fontFamily: 'inherit' }}
            />
          </div>
          {headerActions}
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div style={{ padding: '10px 24px', background: '#eeedfe', borderBottom: '1px solid rgba(91,78,245,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
            {selectedIds.length} {selectedIds.length === 1 ? 'row' : 'rows'} selected
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            {bulkActions.map((ba, idx) => (
              <button
                key={idx}
                onClick={() => ba.action(selectedIds)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 8,
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  border: 'none',
                  cursor: 'pointer',
                  background: ba.variant === 'danger' ? '#B91C1C' : '#1E3A5F',
                  color: '#334155',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                }}
              >
                {ba.label}
              </button>
            ))}
            <button
              onClick={() => setSelectedIds([])}
              style={{ padding: '5px 10px', background: 'transparent', border: 'none', color: '#334155', fontSize: '0.78rem', cursor: 'pointer', fontWeight: 600 }}
            >
              Deselect All
            </button>
          </div>
        </div>
      )}

      {/* Data Table */}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
          <thead>
            <tr style={{ background: '#f8fafc', borderBottom: '1px solid #eef0f6', color: '#334155', fontSize: '0.73rem', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>
              <th style={{ padding: '12px 16px 12px 24px', width: 40 }}>
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  style={{ borderRadius: 4, accentColor: 'var(--brand-primary)', cursor: 'pointer' }}
                />
              </th>
              {columns.map(col => (
                <th
                  key={col.key}
                  onClick={() => handleSort(col.key, col.sortable)}
                  style={{
                    padding: '12px 16px',
                    width: col.width,
                    cursor: col.sortable ? 'pointer' : 'default',
                    userSelect: 'none',
                  }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <span>{col.header}</span>
                    {col.sortable && (
                      <span style={{ fontSize: 10, color: sortKey === col.key ? '#1E3A5F' : '#cbd5e1' }}>
                        {sortKey === col.key ? (sortDir === 'asc' ? '▲' : '▼') : '↕'}
                      </span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paginatedData.map(row => {
              const key = keyExtractor(row);
              const isSelected = selectedIds.includes(key);

              return (
                <tr
                  key={key}
                  onClick={() => onRowClick && onRowClick(row)}
                  style={{
                    borderBottom: '1px solid #f1f3f9',
                    background: isSelected ? '#DBEAFE' : 'transparent',
                    cursor: onRowClick ? 'pointer' : 'default',
                    transition: 'background 0.12s ease',
                  }}
                  onMouseEnter={e => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = '#f8fafc'; }}
                  onMouseLeave={e => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                >
                  <td style={{ padding: '14px 16px 14px 24px' }}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onClick={e => toggleSelectRow(key, e)}
                      onChange={() => {}}
                      style={{ borderRadius: 4, accentColor: 'var(--brand-primary)', cursor: 'pointer' }}
                    />
                  </td>
                  {columns.map(col => (
                    <td key={col.key} style={{ padding: '14px 16px', color: '#334155', verticalAlign: 'middle' }}>
                      {col.render ? col.render(row) : (row as Record<string, unknown>)[col.key] as React.ReactNode}
                    </td>
                  ))}
                </tr>
              );
            })}

            {paginatedData.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} style={{ padding: 0 }}>
                  <EmptyState
                    title={emptyTitle}
                    description={emptyDescription}
                    actionLabel={emptyActionLabel}
                    onAction={onEmptyAction}
                    style={{ border: 'none', borderRadius: 0, padding: '40px 24px' }}
                  />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div style={{ padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #f1f3f9', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ fontSize: '0.78rem', color: '#334155' }}>
          Showing <strong>{sortedData.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}</strong> to <strong>{Math.min(currentPage * pageSize, sortedData.length)}</strong> of <strong>{sortedData.length}</strong> entries
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {/* Rows Per Page Select */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: '#334155' }}>
            <span>Show</span>
            <select
              value={pageSize}
              onChange={e => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
              style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #eef0f6', background: '#f8fafc', fontSize: '0.78rem', outline: 'none' }}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>

          {/* Page Controls */}
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
              style={{
                width: 32, height: 32, borderRadius: 8, border: '1px solid #eef0f6',
                background: '#ffffff', color: currentPage === 1 ? '#cbd5e1' : '#1e2035',
                cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                fontSize: '0.8rem', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              ‹
            </button>
            <span style={{ padding: '0 8px', display: 'flex', alignItems: 'center', fontSize: '0.8rem', fontWeight: 700, color: '#334155' }}>
              {currentPage} / {totalPages}
            </span>
            <button
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
              style={{
                width: 32, height: 32, borderRadius: 8, border: '1px solid #eef0f6',
                background: '#ffffff', color: currentPage === totalPages ? '#cbd5e1' : '#1e2035',
                cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                fontSize: '0.8rem', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              ›
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
