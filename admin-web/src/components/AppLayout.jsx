import {
  BookOutlined,
  CheckCircleOutlined,
  DashboardOutlined,
  LogoutOutlined,
  QuestionCircleOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { Avatar, Button, Layout, Menu } from 'antd';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/AuthContext';

const { Sider, Header, Content } = Layout;
const menuItems = [
  { key: '/dashboard', icon: <DashboardOutlined />, label: 'Tổng quan' },
  { key: '/users', icon: <TeamOutlined />, label: 'Người dùng' },
  { key: '/courses', icon: <BookOutlined />, label: 'Khóa học' },
  { key: '/questions', icon: <QuestionCircleOutlined />, label: 'Câu hỏi' },
  { key: '/achievements', icon: <CheckCircleOutlined />, label: 'Thành tựu' },
];

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const selectedKey = menuItems.find((item) => location.pathname.startsWith(item.key))?.key || '/dashboard';
  const displayName = user?.display_name || user?.name || user?.email || 'Quản trị viên';

  return (
    <Layout className="admin-layout">
      <Sider breakpoint="lg" collapsedWidth="0" className="admin-sider">
        <div className="brand">
          <div className="brand-mark">EL</div>
          <div className="brand-copy"><b>English</b><span>LEARNING ADMIN</span></div>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
        <div className="sider-footer">Nền tảng học tiếng Anh</div>
      </Sider>
      <Layout>
        <Header className="admin-header">
          <div className="header-label">Bảng điều khiển</div>
          <div className="header-user">
            <Avatar style={{ backgroundColor: '#e8eaff', color: '#4d5ce5' }}>
              {displayName.charAt(0).toUpperCase()}
            </Avatar>
            <div className="header-user-name"><b>{displayName}</b><span>Quản trị viên</span></div>
            <Button icon={<LogoutOutlined />} onClick={logout}>Đăng xuất</Button>
          </div>
        </Header>
        <Content className="admin-content"><Outlet /></Content>
      </Layout>
    </Layout>
  );
}
