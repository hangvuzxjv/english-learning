import { ArrowRight, Eye, EyeOff, KeyRound, Mail } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/AuthContext';
import { useToast } from '../hooks/ToastContext';
import Mascot from '../components/Mascot';
import BrandLogo from '../components/BrandLogo';

export default function LoginPage() {
  const navigate = useNavigate();
  const { user, accessToken, saveSession } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  if (accessToken && user?.role === 'admin') return <Navigate to="/dashboard" replace />;

  async function onFinish(values) {
    setLoading(true);
    setErrorText('');
    try {
      const { data } = await api.post('/api/auth/login', values);
      const session = data.data;
      if (!session?.accessToken || session.user?.role !== 'admin') {
        setErrorText('Tài khoản này không có quyền quản trị.');
        return;
      }
      saveSession(session.accessToken, session.user);
      toast.success('Đăng nhập thành công');
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setErrorText(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-brand"><span className="brand-mark"><BrandLogo /></span><span><b>English Learning</b><small>ADMIN</small></span></div>
        <div className="login-intro">
          <div className="eyebrow">KHU VỰC QUẢN TRỊ</div>
          <h1>Chào mừng trở lại</h1>
          <p>Đăng nhập để quản lý nội dung và người học.</p>
        </div>
        {errorText && <div className="form-error"><Mascot variant="sad" alt="" />{errorText}</div>}
        <form className="form-stack" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const email = String(form.get('email') || '').trim();
          const password = String(form.get('password') || '');
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) {
            setErrorText('Nhập email hợp lệ và mật khẩu.');
            return;
          }
          void onFinish({ email, password });
        }}>
          <label className="field-label">Email
            <span className="input-wrap"><Mail size={17} /><input name="email" type="email" placeholder="admin@example.com" autoComplete="username" required /></span>
          </label>
          <label className="field-label">Mật khẩu
            <span className="input-wrap"><KeyRound size={17} /><input name="password" type={showPassword ? 'text' : 'password'} placeholder="Nhập mật khẩu" autoComplete="current-password" required /><button type="button" className="input-icon-button" onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span>
          </label>
          <button type="submit" disabled={loading} className="button button-primary login-submit">{loading ? <span className="spinner spinner-small" /> : <>Đăng nhập <ArrowRight size={17} /></>}</button>
        </form>
        <div className="login-foot">Chỉ dành cho tài khoản có quyền quản trị.</div>
      </section>
    </main>
  );
}
