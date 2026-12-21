import { IconEdit, IconTrash, IconCheck, IconHarassment } from '../../components/common/Icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminLayout } from '../../layouts/AdminLayout';
import { LecturerLayout } from '../../layouts/LecturerLayout';
import { StudentLayout } from '../../layouts/StudentLayout';
import { SuperAdminLayout } from '../../layouts/SuperAdminLayout';
import { apiClient, apiErrorMessage } from '../../services/apiClient';
import { resourceService, type ApiRecord } from '../../services/resourceService';
import {
  RESOURCE_CONFIGS,
  type FieldConfig,
  type ResourceConfig,
  formatDate,
  renderStatus,
} from './resourceConfigs';

type Portal = 'admin' | 'lecturer' | 'student' | 'super_admin';

// Page size kept outside the component so it is never recreated each render
const PAGE_SIZE = 10;

type Props = {
  portal: Portal;
  resource: string;
  title: string;
  writable?: boolean;
  template?: Record<string, unknown>;
};

interface RelationRecord { _id: string; name?: string; title?: string; code?: string; firstName?: string; lastName?: string; subject?: string; studentId?: string; lecturerId?: string; userId?: { name?: string }; departmentId?: { name?: string }; department?: string }

interface RelationOption {
  value: string;
  label: string;
  code?: string;
}

export const ConnectedResourcePage: React.FC<Props> = ({
  portal,
  resource,
  title,
  writable = false,
  template = {},
}) => {
  const [items, setItems] = useState<ApiRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Search & Filter state
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);

  // Auto-dismiss success banner after 4 seconds
  useEffect(() => {
    if (!success) return;
    if (successTimerRef.current) clearTimeout(successTimerRef.current);
    successTimerRef.current = setTimeout(() => setSuccess(''), 4000);
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, [success]);

  // Edit / Create Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<ApiRecord | null>(null);
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);

  // Delete Confirmation Modal state
  const [deleteTarget, setDeleteTarget] = useState<ApiRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Relation lookups cache: { 'faculties': { 'id1': 'Faculty of Computing' } }
  const [relationLookups, setRelationLookups] = useState<Record<string, Record<string, string>>>({});
  const [relationOptions, setRelationOptions] = useState<Record<string, RelationOption[]>>({});

  const config: ResourceConfig = useMemo(() => {
    if (RESOURCE_CONFIGS[resource]) {
      return RESOURCE_CONFIGS[resource];
    }
    // Fallback dynamic config if a custom resource is passed
    return {
      title,
      singularTitle: title.replace(/s$/, ''),
      subtitle: `Manage and inspect ${title.toLowerCase()} records`,
      icon: '',
      themecolor: '#334155',
      fields: Object.keys(template).map((key) => ({
        name: key,
        label: key.replace(/Id$/, '').replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase()),
        type: typeof template[key] === 'number' ? 'number' : typeof template[key] === 'boolean' ? 'switch' : 'text',
        defaultValue: template[key],
      })),
      columns: [
        { key: 'name', header: 'Name' },
        { key: 'title', header: 'Title' },
        { key: 'code', header: 'Code' },
        { key: 'status', header: 'Status', render: (v) => renderStatus(v) },
        { key: 'createdAt', header: 'Created', render: (v) => formatDate(v) },
      ],
    };
  }, [resource, title, template]);

  // Load Main Data
  const load = useCallback(() => resourceService.list<ApiRecord>(resource)
    .then(res => {
      setError('');
      setItems(res.data || []);
    })
    .catch(caught => setError(apiErrorMessage(caught)))
    .finally(() => setLoading(false)), [resource]);

  // Load Relations (e.g. faculties, departments, etc.) for foreign-key dropdowns & friendly table column displays
  const loadRelations = useCallback(() => {
    const relationFields = config.fields.filter((f) => f.type === 'relation' && f.relationResource);
    const uniqueResources = Array.from(new Set(relationFields.map((f) => f.relationResource!)));

    if (uniqueResources.length === 0) return;

    const newLookups: Record<string, Record<string, string>> = {};
    const newOptions: Record<string, RelationOption[]> = {};

    return Promise.all(
      uniqueResources.map(async (relRes) => {
        try {
          let list: Array<{ _id: string; name?: string; title?: string; code?: string; firstName?: string; lastName?: string; subject?: string; studentId?: string; lecturerId?: string }> = [];

          if (relRes === 'students') {
            const res = await apiClient.get<{ data: RelationRecord[] }>('/people/students').catch(() => ({ data: { data: [] } }));
            list = res.data.data.map((s: RelationRecord) => ({
              _id: s._id,
              name: `${s.userId?.name || s.name || 'Student'} (${s.studentId || ''})`,
            }));
          } else if (relRes === 'lecturers') {
            const res = await apiClient.get<{ data: RelationRecord[] }>('/people/lecturers').catch(() => ({ data: { data: [] } }));
            list = res.data.data.map((l: RelationRecord) => ({
              _id: l._id,
              name: `${l.title || 'Dr.'} ${l.userId?.name || l.name || 'Lecturer'} (${l.departmentId?.name || l.department || ''})`,
            }));
          } else {
            const res = await resourceService.list<ApiRecord>(relRes, 1, 150).catch(() => ({ data: [] }));
            list = res.data as RelationRecord[];
          }

          const lookupMap: Record<string, string> = {};
          const optionsList: RelationOption[] = [];

          list.forEach((item) => {
            const id = item._id;
            const label =
              item.name ||
              item.title ||
              item.subject ||
              (item.firstName ? `${item.firstName} ${item.lastName || ''}` : '') ||
              item.code ||
              id;
            lookupMap[id] = label;
            optionsList.push({ value: id, label, code: item.code });
          });

          newLookups[relRes] = lookupMap;
          newOptions[relRes] = optionsList;
        } catch {
          // Ignore lookup failures silently
        }
      })
    ).then(() => {
      setRelationLookups((prev) => ({ ...prev, ...newLookups }));
      setRelationOptions((prev) => ({ ...prev, ...newOptions }));
    });
  }, [config.fields]);

  useEffect(() => {
    void load();
    void loadRelations();
  }, [load, loadRelations]);

  // Open Create Modal
  const openCreate = () => {
    setEditingItem(null);
    const initial: Record<string, unknown> = {};
    config.fields.forEach((f) => {
      if (f.defaultValue !== undefined) {
        initial[f.name] = f.defaultValue;
      } else if (f.type === 'switch') {
        initial[f.name] = false;
      } else if (f.type === 'number') {
        initial[f.name] = f.min ?? 0;
      } else {
        initial[f.name] = '';
      }
    });
    // Merge template overrides if provided
    Object.assign(initial, template);
    setFormData(initial);
    setShowModal(true);
  };

  // Open Edit Modal
  const openEdit = (item: ApiRecord) => {
    setEditingItem(item);
    const initial: Record<string, unknown> = {};
    config.fields.forEach((f) => {
      const val = item[f.name];
      if (val && typeof val === 'object' && '_id' in (val as Record<string, unknown>)) {
        // Unpack populated relation object to its string ID
        initial[f.name] = (val as Record<string, unknown>)._id;
      } else if (val !== undefined) {
        initial[f.name] = val;
      } else {
        initial[f.name] = f.defaultValue ?? '';
      }
    });
    setFormData(initial);
    setShowModal(true);
  };

  // Save Form Handler
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const cleanBody: Record<string, unknown> = { ...formData };
      // Sanitize fields
      config.fields.forEach((f) => {
        if (f.type === 'number') {
          cleanBody[f.name] = Number(cleanBody[f.name]);
        }
      });

      if (editingItem) {
        await resourceService.update(resource, editingItem._id, cleanBody);
        setSuccess(`${config.singularTitle} updated successfully.`);
      } else {
        await resourceService.create(resource, cleanBody);
        setSuccess(`${config.singularTitle} created successfully.`);
      }
      setShowModal(false);
      setLoading(true);
      await load();
    } catch (caught) {
      setError(apiErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  // Confirm Delete Handler
  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await resourceService.remove(resource, deleteTarget._id);
      setSuccess(`${config.singularTitle} deleted successfully.`);
      setDeleteTarget(null);
      setLoading(true);
      await load();
    } catch (caught) {
      setError(apiErrorMessage(caught));
    } finally {
      setDeleting(false);
    }
  };

  // Filtered & Searched Data
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      // Search term filter
      if (search.trim()) {
        const term = search.toLowerCase();
        const matches = Object.entries(item).some(([k, v]) => {
          if (['__v', 'updatedAt', 'universityId', '_id'].includes(k)) return false;
          if (v && typeof v === 'object') {
            const nested = v as Record<string, unknown>;
            return String(nested.name || nested.title || nested.code || '').toLowerCase().includes(term);
          }
          return String(v || '').toLowerCase().includes(term);
        });
        if (!matches) return false;
      }

      // Status filter if applicable
      if (filterStatus !== 'ALL' && item.status) {
        if (String(item.status).toLowerCase() !== filterStatus.toLowerCase()) return false;
      }

      return true;
    });
  }, [items, search, filterStatus]);

  // Paginated Data
  const totalPages = Math.ceil(filteredItems.length / PAGE_SIZE) || 1;
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, currentPage]);

  // Render Form Input Element
  const renderFormField = (field: FieldConfig) => {
    const value = formData[field.name];

    const inputBaseStyle: React.CSSProperties = {
      width: '100%',
      padding: '10px 14px',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-md, 10px)',
      background: 'var(--bg-element)',
      color: 'var(--text-primary)',
      fontSize: '0.875rem',
      outline: 'none',
      fontFamily: 'inherit',
      transition: 'border-color 0.15s ease',
    };

    switch (field.type) {
      case 'textarea':
        return (
          <textarea
            required={field.required}
            rows={4}
            placeholder={field.placeholder}
            value={String(value ?? '')}
            onChange={(e) => setFormData((prev) => ({ ...prev, [field.name]: e.target.value }))}
            style={{ ...inputBaseStyle, resize: 'vertical' }}
          />
        );

      case 'select':
        return (
          <select
            required={field.required}
            value={String(value ?? '')}
            onChange={(e) => setFormData((prev) => ({ ...prev, [field.name]: e.target.value }))}
            style={{ ...inputBaseStyle, cursor: 'pointer' }}
          >
            {field.options?.map((opt) => (
              <option key={String(opt.value)} value={String(opt.value)}>
                {opt.label}
              </option>
            ))}
          </select>
        );

      case 'relation': {
        const options = (field.relationResource && relationOptions[field.relationResource]) || [];
        return (
          <select
            required={field.required}
            value={String(value ?? '')}
            onChange={(e) => setFormData((prev) => ({ ...prev, [field.name]: e.target.value }))}
            style={{ ...inputBaseStyle, cursor: 'pointer' }}
          >
            <option value="">{field.placeholder || `-- Select ${field.label} --`}</option>
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.code ? `[${opt.code}] ` : ''}{opt.label}
              </option>
            ))}
          </select>
        );
      }

      case 'switch':
        return (
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', marginTop: 4 }}>
            <input
              type="checkbox"
              checked={Boolean(value)}
              onChange={(e) => setFormData((prev) => ({ ...prev, [field.name]: e.target.checked }))}
              style={{ width: 18, height: 18, accentColor: 'var(--brand-primary)', cursor: 'pointer' }}
            />
            <span style={{ fontSize: '0.85rem', color: 'var(--text-primary)', fontWeight: 500 }}>
              {field.helpText || `Enable / Activate ${field.label}`}
            </span>
          </label>
        );

      case 'date':
        return (
          <input
            type="date"
            required={field.required}
            value={value ? String(value).slice(0, 10) : ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, [field.name]: e.target.value }))}
            style={inputBaseStyle}
          />
        );

      case 'datetime':
        return (
          <input
            type="datetime-local"
            required={field.required}
            value={value ? String(value).slice(0, 16) : ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, [field.name]: e.target.value }))}
            style={inputBaseStyle}
          />
        );

      case 'time':
        return (
          <input
            type="time"
            required={field.required}
            value={String(value ?? '')}
            onChange={(e) => setFormData((prev) => ({ ...prev, [field.name]: e.target.value }))}
            style={inputBaseStyle}
          />
        );

      case 'number':
        return (
          <input
            type="number"
            required={field.required}
            min={field.min}
            max={field.max}
            step={field.step ?? 1}
            value={value !== undefined ? String(value) : ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, [field.name]: e.target.value }))}
            style={inputBaseStyle}
          />
        );

      default:
        return (
          <input
            type={field.type === 'email' ? 'email' : field.type === 'url' ? 'url' : 'text'}
            required={field.required}
            placeholder={field.placeholder}
            value={String(value ?? '')}
            onChange={(e) => setFormData((prev) => ({ ...prev, [field.name]: e.target.value }))}
            style={inputBaseStyle}
          />
        );
    }
  };

  // Main Page Content
  const content = (
    <div className="ent-page">
      <div className="ent-page-header">
        <div>
          <div className="ent-breadcrumb">
            <span>{portal === 'super_admin' ? 'Platform' : portal === 'lecturer' ? 'Lecturer' : portal === 'student' ? 'Student' : 'University'}</span>
            <span className="ent-breadcrumb-sep">›</span>
            <span>{config.title}</span>
          </div>
          <div className="ent-page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: '1.4rem' }}>{config.icon}</span>
            {config.title}
          </div>
          <div className="ent-page-subtitle">{config.subtitle}</div>
        </div>
        {writable && (
          <button className="ent-primary-btn" onClick={openCreate}>
            <span style={{ fontSize: 16 }}>+</span> Add {config.singularTitle}
          </button>
        )}
      </div>

      <div className="ent-stats-grid">
        {(config.stats || [
          { label: `Total ${config.title}`, calculate: (it: Record<string, unknown>[]) => it.length, icon: config.icon, color: config.themecolor, bg: `${config.themecolor}18` },
          { label: 'Active Records', calculate: (it: Record<string, unknown>[]) => it.filter((i) => !i.status || i.status === 'active' || i.status === 'published').length, icon: <IconCheck size={18} color="#15803D" />, color: '#334155', bg: '#f1f5f9' },
        ]).map((stat, idx) => (
          <div key={idx} className="ent-stat-card">
            <div className="ent-stat-accent" style={{ background: stat.color }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div className="ent-stat-label">{stat.label}</div>
                <div className="ent-stat-value" style={{ marginTop: 6 }}>
                  {loading ? '…' : stat.calculate(items)}
                </div>
              </div>
              <div className="ent-stat-icon" style={{ background: stat.bg, color: stat.color, fontSize: 18 }}>
                {stat.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div style={{ padding: '12px 18px', background: '#FEE2E2', border: '1px solid #FECACA', borderRadius: 10, color: '#B91C1C', marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <IconHarassment size={18} color="#B91C1C" />
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{error}</span>
          </div>
          <button onClick={() => setError('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#B91C1C', fontWeight: 700 }}></button>
        </div>
      )}

      {success && (
        <div style={{ padding: '12px 18px', background: '#DCFCE7', border: '1px solid #BBF7D0', borderRadius: 10, color: '#15803D', marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <IconCheck size={18} color="#15803D" />
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{success}</span>
          </div>
          <button onClick={() => setSuccess('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#15803D', fontWeight: 700 }}></button>
        </div>
      )}

      <div className="ent-table-wrapper">
        {/* Toolbar */}
        <div className="ent-toolbar">
          <div className="ent-toolbar-left">
            <div className="ent-search">
              <span></span>
              <input
                placeholder={`Search ${config.title.toLowerCase()}...`}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            {/* Optional Status filter */}
            {items.some((i) => i.status) && (
              <select
                className="ent-filter-btn"
                value={filterStatus}
                onChange={(e) => {
                  setFilterStatus(e.target.value);
                  setCurrentPage(1);
                }}
                style={{ cursor: 'pointer', outline: 'none' }}
              >
                <option value="ALL">All Statuses</option>
                <option value="active">Active</option>
                <option value="published">Published</option>
                <option value="inactive">Inactive</option>
                <option value="draft">Draft</option>
              </select>
            )}
          </div>

          <div className="ent-toolbar-right">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Showing {filteredItems.length} {filteredItems.length === 1 ? 'record' : 'records'}
            </span>
          </div>
        </div>

        {/* Table View */}
        {loading ? (
          <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
            
            <div>Loading {config.title.toLowerCase()}…</div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="ent-table">
              <thead>
                <tr>
                  {config.columns.map((col) => (
                    <th key={col.key} style={{ width: col.width }}>
                      {col.header}
                    </th>
                  ))}
                  {writable && <th style={{ textAlign: 'right', paddingRight: 24 }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {paginatedItems.map((item) => (
                  <tr key={item._id}>
                    {config.columns.map((col) => {
                      const rawValue = item[col.key];
                      return (
                        <td key={col.key}>
                          {col.render
                            ? col.render(rawValue, item, relationLookups)
                            : rawValue !== undefined && rawValue !== null
                            ? String(rawValue)
                            : '—'}
                        </td>
                      );
                    })}
                    {writable && (
                      <td style={{ textAlign: 'right', paddingRight: 20 }}>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button
                            className="ent-action-btn edit"
                            onClick={() => openEdit(item)}
                            title={`Edit ${config.singularTitle}`}
                          >
                            <IconEdit size={14} />
                          </button>
                          <button
                            className="ent-action-btn danger"
                            onClick={() => setDeleteTarget(item)}
                            title={`Delete ${config.singularTitle}`}
                          >
                            <IconTrash size={14} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}

                {filteredItems.length === 0 && (
                  <tr>
                    <td colSpan={config.columns.length + (writable ? 1 : 0)}>
                      <div className="ent-empty">
                        <div className="ent-empty-icon">{config.icon}</div>
                        <div className="ent-empty-title">No {config.title.toLowerCase()} found</div>
                        <div className="ent-empty-text">
                          {search ? 'Try adjusting your search terms.' : `Start by adding your first ${config.singularTitle.toLowerCase()}.`}
                        </div>
                        {writable && !search && (
                          <button className="ent-primary-btn" style={{ marginTop: 16 }} onClick={openCreate}>
                            + Create {config.singularTitle}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {filteredItems.length > 0 && (
          <div className="ent-pagination">
            <span>
              Showing {Math.min((currentPage - 1) * PAGE_SIZE + 1, filteredItems.length)} to{' '}
              {Math.min(currentPage * PAGE_SIZE, filteredItems.length)} of {filteredItems.length} entries
            </span>
            <div className="ent-pagination-controls">
              <button
                className="ent-page-btn"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              >
                ‹
              </button>
              <button className="ent-page-btn active">{currentPage}</button>
              <button
                className="ent-page-btn"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              >
                ›
              </button>
            </div>
          </div>
        )}
      </div>

      {showModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(4px)',
            zIndex: 300,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            style={{
              background: 'var(--bg-card)',
              borderRadius: 20,
              width: 640,
              maxWidth: '95vw',
              maxHeight: '90vh',
              boxShadow: '0 25px 60px rgba(0,0,0,0.25)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              border: '1px solid var(--border)',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '20px 24px',
                borderBottom: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.2rem', color: 'var(--text-primary)' }}>
                  {editingItem ? `Edit ${config.singularTitle}` : `Add New ${config.singularTitle}`}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                  {editingItem ? 'Update details below and save changes' : 'Fill in the required details to create a new record'}
                </div>
              </div>
              <button
                onClick={() => setShowModal(false)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  border: '1px solid var(--border)',
                  background: 'var(--bg-element)',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 16,
                }}
              >
                
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              <div style={{ padding: 24, overflowY: 'auto', flex: 1 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
                  {config.fields.map((field) => (
                    <div
                      key={field.name}
                      style={{
                        gridColumn: field.fullWidth || field.type === 'textarea' ? '1 / -1' : 'auto',
                      }}
                    >
                      <label
                        style={{
                          display: 'block',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          color: 'var(--text-secondary)',
                          marginBottom: 6,
                        }}
                      >
                        {field.label}
                        {field.required && <span style={{ color: '#334155', marginLeft: 4 }}>*</span>}
                      </label>
                      {renderFormField(field)}
                    </div>
                  ))}
                </div>
              </div>

              {/* Modal Footer */}
              <div
                style={{
                  padding: '16px 24px',
                  borderTop: '1px solid var(--border)',
                  background: 'var(--bg-element)',
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 12,
                }}
              >
                <button
                  type="button"
                  className="ent-secondary-btn"
                  onClick={() => setShowModal(false)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button type="submit" className="ent-primary-btn" disabled={saving}>
                  {saving ? 'Saving…' : editingItem ? 'Save Changes' : `Create ${config.singularTitle}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(4px)',
            zIndex: 350,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            style={{
              background: 'var(--bg-card)',
              borderRadius: 20,
              padding: 28,
              width: 400,
              boxShadow: '0 25px 60px rgba(0,0,0,0.3)',
              textAlign: 'center',
              border: '1px solid var(--border)',
            }}
          >
            <div style={{ fontSize: 38, marginBottom: 12 }}><IconTrash size={14} /></div>
            <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.2rem', color: 'var(--text-primary)', marginBottom: 8 }}>
              Delete {config.singularTitle}?
            </div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 24, lineHeight: 1.5 }}>
              Are you sure you want to delete this record? This action cannot be undone and may affect associated academic data.
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <button
                type="button"
                className="ent-secondary-btn"
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                style={{
                  flex: 1,
                  padding: '9px 16px',
                  background: '#ef4444',
                  color: '#334155',
                  border: 'none',
                  borderRadius: 'var(--radius-md, 10px)',
                  fontWeight: 700,
                  fontSize: '0.875rem',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                {deleting ? 'Deleting…' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (portal === 'student') return <StudentLayout title={config.title}>{content}</StudentLayout>;
  if (portal === 'lecturer') return <LecturerLayout title={config.title}>{content}</LecturerLayout>;
  if (portal === 'super_admin') return <SuperAdminLayout title={config.title}>{content}</SuperAdminLayout>;
  return <AdminLayout title={config.title}>{content}</AdminLayout>;
};
