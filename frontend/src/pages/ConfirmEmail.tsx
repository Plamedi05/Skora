import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { CheckCircle, XCircle } from 'lucide-react';
import './Auth.css';

export const ConfirmEmail: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Token manquant.');
      return;
    }

    const confirmToken = async () => {
      try {
        const response = await axios.post('/api/auth/confirm-email', { token });
        setStatus('success');
        setMessage(response.data.message);
      } catch (err: any) {
        setStatus('error');
        setMessage(err.response?.data?.error || 'Erreur lors de la confirmation.');
      }
    };

    confirmToken();
  }, [token]);

  return (
    <div className="auth-container">
      <div className="auth-card" style={{ textAlign: 'center' }}>
        <h1 className="brand-title">SKORA</h1>
        
        <div style={{ margin: '40px 0' }}>
          {status === 'loading' && <p>Verification en cours...</p>}
          
          {status === 'success' && (
            <div>
              <CheckCircle size={60} color="#2e7d32" style={{ margin: '0 auto 20px' }} />
              <div className="success-msg">{message}</div>
            </div>
          )}

          {status === 'error' && (
            <div>
              <XCircle size={60} color="#d32f2f" style={{ margin: '0 auto 20px' }} />
              <div className="error-msg">{message}</div>
            </div>
          )}
        </div>

        <Link to="/login">
          <button className="submit-btn">Aller à la connexion</button>
        </Link>
      </div>
    </div>
  );
};
