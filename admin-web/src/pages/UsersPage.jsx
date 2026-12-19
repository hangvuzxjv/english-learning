import { useCallback, useEffect, useState } from 'react';
import { Avatar, Button, Input, message, Popconfirm, Select, Space, Table, Tag } from 'antd';
import { DeleteOutlined, SearchOutlined } from '@ant-design/icons';
import PageTitle from '../components/PageTitle';
import useDebounce from '../hooks/useDebounce';
import { api, getErrorMessage } from '../services/api';

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [messageApi, contextHolder] = message.useMessage();
  const debouncedSearch = useDebounce(search);

  const loadUsers = useCallback(async (page = 1, query = debouncedSearch) => {
    setLoading(true);
    try {
      const { data } = await api.get('/api/auth/users', {
        params: { page, limit: pagination.pageSize, search: query || undefined },
      });
      setUsers(data.data.users);
      setPagination((current) => ({
        ...current,
        current: data.data.pagination.page,
        pageSize: data.data.pagination.limit,
        total: data.data.pagination.total,
      }));
    } catch (error) {
      messageApi.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, messageApi, pagination.pageSize]);

  useEffect(() => { loadUsers(1, debouncedSearch); }, [debouncedSearch, loadUsers]);

  async function changeRole(userId, role) {
    try {
      await api.put(`/api/auth/users/${userId}/role`, { role });
      messageApi.success('Đã cập nhật vai trò');
      loadUsers(pagination.current);
    } catch (error) {
      messageApi.error(getErrorMessage(error));
    }
  }

  async function deleteUser(userId) {
    try {
      await api.delete(`/api/auth/users/${userId}`);
      messageApi.success('Đã xóa người dùng');
      loadUsers(users.length === 1 && pagination.current > 1 ? pagination.current - 1 : pagination.current);
    } catch (error) {
      messageApi.error(getErrorMessage(error));
    }
  }

  const columns = [
    {
      title: 'Người dùng',
      dataIndex: 'display_name',
      render: (name, record) => (
        <div className="table-user">
          <Avatar src={record.avatar}>{(name || record.email || '?').charAt(0).toUpperCase()}</Avatar>
          <div><b>{name || 'Chưa đặt tên'}</b><span className="muted">{record.email}</span></div>
        </div>
      ),
    },
    { title: 'Vai trò', dataIndex: 'role', width: 180, render: (role, record) => (
      <Select
        value={role}
        options={[
          { value: 'learner', label: <Tag color="blue">Người học</Tag> },
          { value: 'admin', label: <Tag color="purple">Quản trị viên</Tag> },
        ]}
        onChange={(value) => changeRole(record.id, value)}
        style={{ width: 155 }}
      />
    ) },
    { title: 'Ngày tham gia', dataIndex: 'created_at', width: 170, render: (value) => value ? new Date(value).toLocaleDateString('vi-VN') : '—' },
    { title: '', key: 'actions', width: 90, align: 'right', render: (_, record) => (
      <Popconfirm title="Xóa người dùng này?" description="Thao tác này không thể hoàn tác." okText="Xóa" cancelText="Hủy" okButtonProps={{ danger: true }} onConfirm={() => deleteUser(record.id)}>
        <Button danger type="text" icon={<DeleteOutlined />} aria-label="Xóa người dùng" />
      </Popconfirm>
    ) },
  ];

  return (
    <>
      {contextHolder}
      <PageTitle
        title="Người dùng"
        subtitle="Tìm kiếm, phân quyền và quản lý tài khoản."
        extra={<Input.Search allowClear placeholder="Tìm theo tên hoặc email" prefix={<SearchOutlined />} value={search} onChange={(event) => setSearch(event.target.value)} style={{ width: 300 }} />}
      />
      <div className="content-card table-card">
        <Table
          rowKey="id"
          columns={columns}
          dataSource={users}
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: false,
            showTotal: (total) => `${total} người dùng`,
            onChange: (page) => loadUsers(page),
          }}
        />
      </div>
    </>
  );
}
