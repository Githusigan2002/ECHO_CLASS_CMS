import { Alert, Box, Button, CircularProgress, MenuItem, Paper, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { AdminLayout } from '../../../layouts/AdminLayout';
import { apiErrorMessage } from '../../../services/apiClient';
import { resourceService, type ApiRecord } from '../../../services/resourceService';
import { studentService } from '../../../services/studentService';

type Option = ApiRecord & { name: string; code?: string };
const refId = (value: unknown) => typeof value === 'object' && value ? String((value as { _id?: string })._id || '') : String(value || '');
const initial = { firstName: '', lastName: '', email: '', password: '', studentId: '', registrationNo: '', departmentId: '', courseId: '', batchId: '', classId: '' };

export const AddStudentPage = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [options, setOptions] = useState({ departments: [] as Option[], programmes: [] as Option[], batches: [] as Option[], classes: [] as Option[] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void Promise.all(['departments', 'programmes', 'batches', 'classes'].map((name) => resourceService.list<Option>(name)))
      .then(([departments, programmes, batches, classes]) => setOptions({ departments: departments.data, programmes: programmes.data, batches: batches.data, classes: classes.data }))
      .catch((caught) => setError(apiErrorMessage(caught))).finally(() => setLoading(false));
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError('');
    try { await studentService.addStudent(form); navigate('/admin/students', { replace: true }); }
    catch (caught) { setError(apiErrorMessage(caught)); }
    finally { setSaving(false); }
  };

  const field = (key: keyof typeof form, label: string, type = 'text') => (
    <TextField required fullWidth label={label} type={type} value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} />
  );
  const select = (key: keyof typeof form, label: string, values: Option[]) => (
    <TextField required select fullWidth label={label} value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}>
      {values.map((value) => <MenuItem key={value._id} value={value._id}>{value.code ? `${value.code} — ` : ''}{value.name}</MenuItem>)}
    </TextField>
  );
  const programmes = options.programmes.filter((item) => !form.departmentId || refId(item.departmentId) === form.departmentId);
  const batches = options.batches.filter((item) => !form.courseId || refId(item.courseId) === form.courseId);
  const classes = options.classes.filter((item) => !form.batchId || refId(item.batchId) === form.batchId);

  return <AdminLayout title="Add Student"><Box className="ent-page"><Typography variant="h4" sx={{ fontWeight: 800 }}>Add New Student</Typography><Typography color="text.secondary" sx={{ mb: 3 }}>Creates both the login account and linked student profile.</Typography>
    {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
    <Paper component="form" onSubmit={submit} sx={{ p: 3, maxWidth: 760 }}><Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
      {field('firstName', 'First name')}{field('lastName', 'Last name')}{field('email', 'Email', 'email')}{field('password', 'Initial password', 'password')}{field('studentId', 'Student ID')}{field('registrationNo', 'Registration number')}
      {select('departmentId', 'Department', options.departments)}{select('courseId', 'Programme', programmes)}{select('batchId', 'Batch', batches)}{select('classId', 'Class', classes)}
    </Box><Box sx={{ display: 'flex', gap: 2, mt: 3 }}><Button onClick={() => navigate('/admin/students')}>Cancel</Button><Button type="submit" variant="contained" disabled={loading || saving}>{saving ? <CircularProgress size={22} /> : 'Create student'}</Button></Box></Paper>
  </Box></AdminLayout>;
};
