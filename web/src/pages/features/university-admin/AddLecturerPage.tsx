import { Alert, Box, Button, CircularProgress, MenuItem, Paper, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { AdminLayout } from '../../../layouts/AdminLayout';
import { apiErrorMessage } from '../../../services/apiClient';
import { lecturerService } from '../../../services/lecturerService';
import { resourceService, type ApiRecord } from '../../../services/resourceService';

type Department = ApiRecord & { name: string; code: string };
const initial = { title: 'Dr.', firstName: '', lastName: '', email: '', password: '', lecturerId: '', departmentId: '', designation: '', qualifications: '', office: '', specialization: '' };

export const AddLecturerPage = () => {
  const navigate = useNavigate(); const [form, setForm] = useState(initial); const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [error, setError] = useState('');
  useEffect(() => { void resourceService.list<Department>('departments').then((result) => setDepartments(result.data)).catch((caught) => setError(apiErrorMessage(caught))).finally(() => setLoading(false)); }, []);
  const submit = async (event: FormEvent) => { event.preventDefault(); setSaving(true); setError(''); try { await lecturerService.addLecturer(form); navigate('/admin/lecturers', { replace: true }); } catch (caught) { setError(apiErrorMessage(caught)); } finally { setSaving(false); } };
  const field = (key: keyof typeof form, label: string, type = 'text') => <TextField required fullWidth label={label} type={type} value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} />;
  return <AdminLayout title="Add Lecturer"><Box className="ent-page"><Typography variant="h4" sx={{ fontWeight: 800 }}>Add New Lecturer</Typography><Typography color="text.secondary" sx={{ mb: 3 }}>Creates both the login account and linked lecturer profile.</Typography>{error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
    <Paper component="form" onSubmit={submit} sx={{ p: 3, maxWidth: 760 }}><Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
      <TextField select label="Title" value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}>{['Dr.', 'Prof.', 'Mr.', 'Ms.'].map((title) => <MenuItem key={title} value={title}>{title}</MenuItem>)}</TextField>
      {field('lecturerId', 'Lecturer ID')}{field('firstName', 'First name')}{field('lastName', 'Last name')}{field('email', 'Email', 'email')}{field('password', 'Initial password', 'password')}
      <TextField required select label="Department" value={form.departmentId} onChange={(event) => setForm((current) => ({ ...current, departmentId: event.target.value }))}>{departments.map((department) => <MenuItem key={department._id} value={department._id}>{department.code} — {department.name}</MenuItem>)}</TextField>
      {field('designation', 'Designation')}{field('qualifications', 'Qualifications')}{field('office', 'Office')}{field('specialization', 'Specialization')}
    </Box><Box sx={{ display: 'flex', gap: 2, mt: 3 }}><Button onClick={() => navigate('/admin/lecturers')}>Cancel</Button><Button type="submit" variant="contained" disabled={loading || saving}>{saving ? <CircularProgress size={22} /> : 'Create lecturer'}</Button></Box></Paper>
  </Box></AdminLayout>;
};
