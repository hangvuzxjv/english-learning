import { useCallback, useEffect, useState } from 'react';
import { Search, Trash2, Users, ChevronLeft, ChevronRight, UserRound } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { api, getErrorMessage } from '../services/api';
import useDebounce from '../hooks/useDebounce';
import { useToast } from '../hooks/ToastContext';
import { Badge, Button, EmptyState, PageHeader, Skeleton } from '../components/ui';

function joinedDate(user) {
  const value = user.created_at || user.createdAt;
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN');
}

export default function UsersPage() {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [search, setSearch] = useState(params.get('search') || '');
  const [loading, setLoading] = useState(true);
  const query = useDebounce(search);

  useEffect(() => {
    const urlSearch = params.get('search') || '';
    if (urlSearch !== search && urlSearch !== query) setSearch(urlSearch);
  }, [params]);

  const loadUsers = useCallback(async (page = 1, searchValue = query) => {
    setLoading(true);
    try {
      const { data } = await api.get('/api/auth/users', { params: { page, limit: pagination.limit, search: searchValue || undefined } });
      setUsers(data.data.users || []);
      setPagination(data.data.pagination);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [pagination.limit, query, toast]);

  useEffect(() => {
    setParams(query ? { search: query } : {}, { replace: true });
    void loadUsers(1, query);
  }, [query, loadUsers, setParams]);

  async function changeRole(userId, role) {
    try {
      await api.put(`/api/auth/users/${userId}/role`, { role });
      toast.success('Đã cập nhật vai trò người dùng.');
      void loadUsers(pagination.page);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function deleteUser(user) {
    if (!window.confirm(`Xóa tài khoản ${user.name || user.email}?\n\nThao tác này không thể hoàn tác.`)) return;
    try {
      await api.delete(`/api/auth/users/${user.id}`);
      toast.success('Đã xóa tài khoản người dùng.');
      void loadUsers(users.length === 1 && pagination.page > 1 ? pagination.page - 1 : pagination.page);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return <>
    <PageHeader eyebrow="QUẢN LÝ TÀI KHOẢN" title="Người dùng" subtitle="Quản lý thành viên, vai trò và hoạt động học tập." action={<div className="page-stat"><Users size={18} /><b>{pagination.total.toLocaleString('vi-VN')}</b><span>tài khoản</span></div>} />
    <section className="surface-card data-card">
      <div className="table-toolbar"><div><h2>Danh sách người dùng</h2><p>Tìm kiếm và cập nhật vai trò thành viên.</p></div><label className="table-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm tên hoặc email..." /></label></div>
      {loading ? <Skeleton rows={7} /> : users.length ? <>
        <div className="table-scroll"><table className="data-table"><thead><tr><th>Người dùng</th><th>Vai trò</th><th>Ngày tham gia</th><th>XP</th><th>Chuỗi ngày</th><th></th></tr></thead><tbody>
          {users.map((user) => {
            const name = user.name || user.display_name || `Người dùng #${user.id}`;
            return <tr key={user.id}>
              <td><div className="user-cell"><span className="user-avatar">{user.avatar ? <img src={user.avatar} alt="" /> : name.charAt(0).toUpperCase()}</span><div><strong>{name}</strong><small>{user.email}</small></div></div></td>
              <td><label className="role-select-wrap"><Badge tone={user.role === 'admin' ? 'purple' : 'green'}>{user.role === 'admin' ? 'Quản trị viên' : 'Người học'}</Badge><select aria-label={`Đổi vai trò ${name}`} value={user.role} onChange={(event) => changeRole(user.id, event.target.value)}><option value="learner">Người học</option><option value="admin">Quản trị viên</option></select></label></td>
              <td>{joinedDate(user)}</td>
              <td><span className="table-xp">{user.xp === undefined ? '—' : `${Number(user.xp).toLocaleString('vi-VN')} XP`}</span></td>
              <td>{user.streak === undefined ? '—' : <Badge tone="orange">{user.streak} ngày</Badge>}</td>
              <td className="align-right"><button className="icon-button danger-hover" title="Xóa người dùng" aria-label="Xóa người dùng" onClick={() => deleteUser(user)}><Trash2 size={17} /></button></td>
            </tr>;
          })}
        </tbody></table></div>
        <div className="table-pagination"><span>Hiển thị {users.length ? (pagination.page - 1) * pagination.limit + 1 : 0}–{Math.min(pagination.page * pagination.limit, pagination.total)} trong {pagination.total} tài khoản</span><div><button className="icon-button" disabled={pagination.page <= 1} onClick={() => loadUsers(pagination.page - 1)} aria-label="Trang trước"><ChevronLeft size={17} /></button><strong>{pagination.page} / {Math.max(pagination.totalPages, 1)}</strong><button className="icon-button" disabled={pagination.page >= pagination.totalPages} onClick={() => loadUsers(pagination.page + 1)} aria-label="Trang sau"><ChevronRight size={17} /></button></div></div>
      </> : <EmptyState icon={UserRound} title={query ? 'Không tìm thấy người dùng' : 'Chưa có người dùng'} description={query ? 'Thử từ khóa khác để tìm tài khoản.' : 'Tài khoản mới sẽ xuất hiện tại đây.'} action={query && <Button onClick={() => setSearch('')}>Xóa tìm kiếm</Button>} />}
    </section>
  </>;
}
