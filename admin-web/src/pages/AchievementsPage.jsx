import { useEffect, useState } from 'react';
import { App as AntApp, Button, Form, Input, Modal, Popconfirm, Table } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import PageTitle from '../components/PageTitle';
import { api, getErrorMessage } from '../services/api';

export default function AchievementsPage() {
  const { message } = AntApp.useApp();
  const [achievements, setAchievements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form] = Form.useForm();

  async function loadAchievements() {
    setLoading(true);
    try {
      const { data } = await api.get('/api/progress/achievements');
      setAchievements(data.data);
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { loadAchievements(); }, []);

  function openForm(item = null) {
    setEditing(item);
    form.setFieldsValue(item || { name: '', description: '' });
    setOpen(true);
  }

  async function save() {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (editing) await api.put(`/api/progress/achievements/${editing.id}`, values);
      else await api.post('/api/progress/achievements', values);
      message.success(editing ? 'Đã cập nhật thành tựu' : 'Đã tạo thành tựu');
      setOpen(false);
      loadAchievements();
    } catch (error) {
      if (error?.errorFields) return;
      message.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function remove(item) {
    try {
      await api.delete(`/api/progress/achievements/${item.id}`);
      message.success('Đã xóa thành tựu');
      loadAchievements();
    } catch (error) {
      message.error(getErrorMessage(error));
    }
  }

  const columns = [
    { title: 'Tên thành tựu', dataIndex: 'name', render: (name) => <b>{name}</b> },
    { title: 'Mô tả', dataIndex: 'description' },
    { title: 'Ngày tạo', dataIndex: 'created_at', width: 160, render: (value) => value ? new Date(value).toLocaleDateString('vi-VN') : '—' },
    { title: '', key: 'actions', width: 100, align: 'right', render: (_, item) => (
      <div className="action-buttons">
        <Button type="text" icon={<EditOutlined />} onClick={() => openForm(item)} aria-label="Sửa thành tựu" />
        <Popconfirm title="Xóa thành tựu?" description="Thành tựu đã cấp cũng sẽ bị gỡ khỏi người dùng." okText="Xóa" cancelText="Hủy" okButtonProps={{ danger: true }} onConfirm={() => remove(item)}>
          <Button danger type="text" icon={<DeleteOutlined />} aria-label="Xóa thành tựu" />
        </Popconfirm>
      </div>
    ) },
  ];

  return (
    <>
      <PageTitle title="Thành tựu" subtitle="Tạo phần thưởng và quản lý các mục tiêu học tập." extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => openForm()}>Thêm thành tựu</Button>} />
      <div className="content-card table-card"><Table rowKey="id" columns={columns} dataSource={achievements} loading={loading} pagination={{ pageSize: 10 }} /></div>
      <Modal title={editing ? 'Sửa thành tựu' : 'Thêm thành tựu'} open={open} onCancel={() => setOpen(false)} onOk={save} confirmLoading={saving} okText="Lưu" cancelText="Hủy" destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="Tên" rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập tên' }, { max: 100, message: 'Tối đa 100 ký tự' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="Mô tả" rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập mô tả' }, { max: 500, message: 'Tối đa 500 ký tự' }]}>
            <Input.TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
