import { useEffect, useRef, useState } from 'react';
import {
  Activity, Archive, Award, BarChart3, BookOpen, ChevronRight, Command,
  LayoutDashboard, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search,
  Sun, Users, X, Zap,
} from 'lucide-react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/AuthContext';
import { IconButton } from '../components/ui';
import useDebounce from '../hooks/useDebounce';
import { api } from '../services/api';
import BrandLogo from '../components/BrandLogo';

const links = [
  { path: '/dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { path: '/users', label: 'Người dùng', icon: Users },
  { path: '/courses', label: 'Khóa học', icon: BookOpen },
  { path: '/questions', label: 'Câu hỏi', icon: Activity },
  { path: '/stats', label: 'Thống kê', icon: BarChart3 },
  { path: '/quests', label: 'Nhiệm vụ', icon: Archive },
  { path: '/achievements', label: 'Thành tựu', icon: Award },
];

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('admin-sidebar-collapsed') === 'true');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchResults, setSearchResults] = useState({ users: [], courses: [] });
  const searchQuery = useDebounce(search.trim(), 220);
  const [theme, setTheme] = useState(() => localStorage.getItem('admin-theme') || 'light');
  const active = links.find((item) => location.pathname.startsWith(item.path)) || links[0];
  const displayName = user?.name || user?.display_name || user?.email || 'Quản trị viên';

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('admin-theme', theme);
  }, [theme]);
  useEffect(() => setMobileOpen(false), [location.pathname]);

  useEffect(() => {
    if (!profileOpen) return undefined;
    function handlePointerDown(event) {
      if (!profileMenuRef.current?.contains(event.target)) setProfileOpen(false);
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') setProfileOpen(false);
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileOpen]);

  useEffect(() => {
    let activeRequest = true;
    if (!searchQuery) {
      setSearchResults({ users: [], courses: [] });
      return () => { activeRequest = false; };
    }
    Promise.all([
      api.get('/api/auth/users', { params: { page: 1, limit: 5, search: searchQuery } }),
      api.get('/api/courses', { params: { include_unpublished: true, search: searchQuery } }),
    ]).then(([usersResponse, coursesResponse]) => {
      if (activeRequest) {
        setSearchResults({
          users: usersResponse.data.data.users || [],
          courses: (coursesResponse.data.data || []).slice(0, 5),
        });
        setSearchOpen(true);
      }
    }).catch(() => {
      if (activeRequest) setSearchResults({ users: [], courses: [] });
    });
    return () => { activeRequest = false; };
  }, [searchQuery]);

  function submitSearch(event) {
    event.preventDefault();
    if (searchResults.users.length) {
      navigate(`/users?search=${encodeURIComponent(search.trim())}`);
    } else if (searchResults.courses.length) {
      navigate(`/courses/${searchResults.courses[0].id}`);
    } else if (search.trim()) {
      navigate(`/users?search=${encodeURIComponent(search.trim())}`);
    }
    setSearchOpen(false);
  }

  function openUserResult(person) {
    navigate(`/users?search=${encodeURIComponent(person.email)}`);
    setSearchOpen(false);
  }

  function openCourseResult(course) {
    navigate(`/courses/${course.id}`);
    setSearchOpen(false);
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
          <div className="brand-mark"><BrandLogo /></div>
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
            <div className="global-search-wrap">
              <form className="global-search" onSubmit={submitSearch}><Search size={17} /><input value={search} onFocus={() => setSearchOpen(true)} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === 'Escape') setSearchOpen(false); }} placeholder="Tìm người dùng, khóa học..." /><kbd><Command size={11} /> K</kbd></form>
              {searchOpen && searchQuery && <div className="global-search-results">
                {searchResults.users.length > 0 && <><div className="search-result-label">Người dùng</div>{searchResults.users.map((person) => <button key={person.id} onClick={() => openUserResult(person)}><span className="search-result-avatar">{(person.name || person.email).charAt(0).toUpperCase()}</span><span><b>{person.name || `Người dùng #${person.id}`}</b><small>{person.email}</small></span></button>)}</>}
                {searchResults.courses.length > 0 && <><div className="search-result-label">Khóa học</div>{searchResults.courses.map((course) => <button key={course.id} onClick={() => openCourseResult(course)}><BookOpen size={16} /><span><b>{course.title}</b><small>{course.language_code || 'en'}</small></span></button>)}</>}
                {!searchResults.users.length && !searchResults.courses.length && <div className="search-no-results">Không tìm thấy người dùng hoặc khóa học.</div>}
              </div>}
            </div>
            <IconButton label={theme === 'light' ? 'Bật giao diện tối' : 'Bật giao diện sáng'} onClick={() => setTheme((value) => value === 'light' ? 'dark' : 'light')}>{theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}</IconButton>
            <div className="profile-menu-wrap" ref={profileMenuRef}>
              <button className="profile-trigger" aria-expanded={profileOpen} onClick={() => setProfileOpen((value) => !value)}><span className="profile-avatar">{displayName.charAt(0).toUpperCase()}</span><span className="profile-label"><b>{displayName}</b><small>Quản trị viên</small></span></button>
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
