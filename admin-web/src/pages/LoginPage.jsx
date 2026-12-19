import { LockOutlined, MailOutlined } from '@ant-design/icons';
import { Alert, Button, Form, Input, message } from 'antd';
import { Navigate, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/AuthContext';

export default function LoginPage() {
  const navigate = useNavigate();
  const { user, accessToken, saveSession } = useAuth();
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [messageApi, contextHolder] = message.useMessage();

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
      messageApi.success('Đăng nhập thành công');
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setErrorText(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      {contextHolder}
      <section className="login-card">
        <div className="login-brand"><span className="brand-mark">EL</span><span>English Learning</span></div>
        <div className="login-intro">
          <div className="eyebrow">KHU VỰC QUẢN TRỊ</div>
          <h1>Chào mừng trở lại</h1>
          <p>Đăng nhập để quản lý nội dung và người học.</p>
        </div>
        {errorText && <Alert type="error" showIcon message={errorText} className="login-alert" />}
        <Form layout="vertical" onFinish={onFinish} requiredMark={false} size="large">
          <Form.Item
            label="Email"
            name="email"
            rules={[
              { required: true, message: 'Vui lòng nhập email' },
              { type: 'email', message: 'Email không hợp lệ' },
            ]}
          >
            <Input prefix={<MailOutlined />} placeholder="admin@example.com" autoComplete="username" />
          </Form.Item>
          <Form.Item
            label="Mật khẩu"
            name="password"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu' }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="Nhập mật khẩu" autoComplete="current-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={loading} className="login-submit">
            Đăng nhập
          </Button>
        </Form>
        <div className="login-foot">Chỉ dành cho tài khoản có quyền quản trị.</div>
      </section>
    </main>
  );
}
