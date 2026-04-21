import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useTheme } from '../context/ThemeContext';
import { Plus, Search, X } from 'lucide-react';

interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  position: string;
  startDate: string;
  status: string;
}

export const EmployeesPage: React.FC = () => {
  const { t, language } = useTheme();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', department: '', position: '', startDate: '' });

  const token = localStorage.getItem('skora_token');
  const headers = { Authorization: `Bearer ${token}` };

  const fetchEmployees = async () => {
    try {
      const res = await axios.get('/api/v1/employees', { headers });
      setEmployees(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchEmployees(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.post('/api/v1/employees', form, { headers });
      setForm({ firstName: '', lastName: '', email: '', department: '', position: '', startDate: '' });
      setShowForm(false);
      fetchEmployees();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Erreur');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(language === 'fr' ? 'Supprimer cet employé ?' : 'Delete this employee?')) return;
    try {
      await axios.delete(`/api/v1/employees/${id}`, { headers });
      fetchEmployees();
    } catch (err) {
      console.error(err);
    }
  };

  const filtered = employees.filter(
    (e) =>
      e.firstName.toLowerCase().includes(search.toLowerCase()) ||
      e.lastName.toLowerCase().includes(search.toLowerCase()) ||
      e.department.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <div className="placeholder-page"><p>{t('loading')}</p></div>;

  return (
    <div className="module-page">
      <div className="module-header">
        <h2>{t('employees')}</h2>
        <button className="primary-btn" onClick={() => setShowForm(!showForm)}>
          {showForm ? <X size={18} /> : <Plus size={18} />}
          <span>{showForm ? (language === 'fr' ? 'Annuler' : 'Cancel') : (language === 'fr' ? 'Nouvel employé' : 'New employee')}</span>
        </button>
      </div>

      {showForm && (
        <form className="module-form" onSubmit={handleCreate}>
          <div className="form-row">
            <input placeholder={language === 'fr' ? 'Prénom' : 'First name'} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required />
            <input placeholder={language === 'fr' ? 'Nom' : 'Last name'} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required />
          </div>
          <div className="form-row">
            <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            <input placeholder={language === 'fr' ? 'Département' : 'Department'} value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
          </div>
          <div className="form-row">
            <input placeholder={language === 'fr' ? 'Poste' : 'Position'} value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} />
            <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
          </div>
          <button type="submit" className="primary-btn">{language === 'fr' ? 'Créer' : 'Create'}</button>
        </form>
      )}

      <div className="search-bar">
        <Search size={18} />
        <input
          placeholder={language === 'fr' ? 'Rechercher un employé...' : 'Search an employee...'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <p>{language === 'fr' ? 'Aucun employé trouvé.' : 'No employees found.'}</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>{language === 'fr' ? 'Nom' : 'Name'}</th>
                <th>Email</th>
                <th>{language === 'fr' ? 'Département' : 'Department'}</th>
                <th>{language === 'fr' ? 'Poste' : 'Position'}</th>
                <th>{language === 'fr' ? 'Date début' : 'Start date'}</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((emp) => (
                <tr key={emp.id}>
                  <td className="name-cell">{emp.firstName} {emp.lastName}</td>
                  <td>{emp.email}</td>
                  <td>{emp.department}</td>
                  <td>{emp.position}</td>
                  <td>{emp.startDate ? new Date(emp.startDate).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US') : '—'}</td>
                  <td>
                    <button className="delete-btn" onClick={() => handleDelete(emp.id)}>
                      <X size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
