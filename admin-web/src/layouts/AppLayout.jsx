import { useEffect, useState } from 'react';
import {
  Activity, Award, BookOpen, ChevronDown, ChevronLeft, ChevronRight, Command,
  LayoutDashboard, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search,
  Sun, Users, X, Zap,
} from 'lucide-react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/AuthContext';
import { IconButton } from '../components/ui';

const links = [
  { path: '/dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { path: '/users', label: 'Người dùng', icon: Users },
  { path: '/courses', label: 'Khóa học', icon: BookOpen },
  { path: '/questions', label: 'Câu hỏi', icon: Activity },
  { path: '/achievements', label: 'Thành tựu', icon: Award },
];

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('admin-sidebar-collapsed') === 'true');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [theme, setTheme] = useState(() => localStorage.getItem('admin-theme') || 'light');
  const active = links.find((item) => location.pathname.startsWith(item.path)) || links[0];
  const displayName = user?.name || user?.display_name || user?.email || 'Quản trị viên';

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('admin-theme', theme);
  }, [theme]);
  useEffect(() => setMobileOpen(false), [location.pathname]);

  function submitSearch(event) {
    event.preventDefault();
    navigate(`/users?search=${encodeURIComponent(search.trim())}`);
  }

  function toggleCollapsed() {
    setCollapsed((value) => {
      localStorage.setItem('admin-sidebar-collapsed', String(!value));
      return !value;
    });
  }

  return (
    <div className={`admin-shell min-h-screen ${collapsed ? 'sidebar-collapsed' : ''}`}>
      {mobileOpen && <button className="drawer-scrim" aria-label="Đóng menu" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? 'sidebar-mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark"><BookOpen size={21} strokeWidth={2.2} /></div>
          {!collapsed && <div className="brand-copy"><strong>English Learning</strong><span>Admin</span></div>}
          <button className="mobile-close" onClick={() => setMobileOpen(false)} aria-label="Đóng menu"><X size={19} /></button>
        </div>
        <div className="sidebar-label">{!collapsed && 'MENU CHÍNH'}</div>
        <nav className="sidebar-nav">
          {links.map(({ path, label, icon: Icon }) => <button key={path} className={`nav-link ${location.pathname.startsWith(path) ? 'nav-link-active' : ''}`} title={collapsed ? label : undefined} onClick={() => navigate(path)}><Icon size={19} strokeWidth={1.8} /><span>{!collapsed && label}</span>{path === '/dashboard' && !collapsed && <span className="nav-indicator" />}</button>)}
        </nav>
        {!collapsed && <div className="sidebar-promo"><div className="promo-icon"><Zap size={17} fill="currentColor" /></div><strong>Học mỗi ngày</strong><p>Truyền cảm hứng và giúp người học tiến bộ.</p><div className="promo-progress"><i /></div><small>Nền tảng học tập · 2026</small></div>}
        <button className="collapse-toggle" onClick={toggleCollapsed} title={collapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}>{collapsed ? <PanelLeftOpen size={18} /> : <><PanelLeftClose size={18} /><span>Thu gọn menu</span></>}</button>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left"><IconButton className="mobile-menu-button" label="Mở menu" onClick={() => setMobileOpen(true)}><Menu size={20} /></IconButton><div><span className="breadcrumb-muted">Trang quản trị</span><ChevronRight size={14} /><strong>{active.label}</strong></div></div>
          <div className="topbar-actions">
            <form className="global-search" onSubmit={submitSearch}><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm người dùng..." /><kbd><Command size={11} /> K</kbd></form>
            <IconButton label={theme === 'light' ? 'Bật giao diện tối' : 'Bật giao diện sáng'} onClick={() => setTheme((value) => value === 'light' ? 'dark' : 'light')}>{theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}</IconButton>
            <div className="profile-menu-wrap">
              <button className="profile-trigger" onClick={() => setProfileOpen((value) => !value)}><span className="profile-avatar">{displayName.charAt(0).toUpperCase()}</span><span className="profile-label"><b>{displayName}</b><small>Quản trị viên</small></span><ChevronDown size={15} /></button>
              {profileOpen && <div className="profile-popover"><div className="popover-identity"><b>{displayName}</b><small>{user?.email}</small></div><button onClick={() => { setProfileOpen(false); logout(); }}><LogOut size={16} /> Đăng xuất</button></div>}
            </div>
          </div>
        </header>
        <main className="main-content w-full flex-1"><Outlet /></main>
        <footer className="page-footer"><span>© 2026 English Learning Admin</span><span>Học vui, tiến bộ mỗi ngày <span className="footer-heart">♥</span></span></footer>
      </div>
    </div>
  );
}
