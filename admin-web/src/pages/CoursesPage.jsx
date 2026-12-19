import { useEffect, useState } from 'react';
import { App as AntApp, Button, Form, Input, InputNumber, Modal, Popconfirm, Switch, Table, Tag } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import PageTitle from '../components/PageTitle';
import { api, getErrorMessage } from '../services/api';

function CourseForm({ form }) {
  return (
    <Form form={form} layout="vertical" initialValues={{ language_code: 'en', order_index: 0, is_published: false }}>
      <Form.Item name="title" label="Tên khóa học" rules={[{ required: true, whitespace: true, message: 'Nhập tên khóa học' }, { max: 150, message: 'Tối đa 150 ký tự' }]}>
        <Input />
      </Form.Item>
      <Form.Item name="language_code" label="Mã ngôn ngữ" rules={[{ required: true, pattern: /^[a-zA-Z]{2,10}(?:-[a-zA-Z0-9]{2,8})*$/, message: 'Ví dụ: en hoặc en-US' }]}>
        <Input placeholder="en" />
      </Form.Item>
      <Form.Item name="description" label="Mô tả"><Input.TextArea rows={3} maxLength={2000} /></Form.Item>
      <div className="form-grid">
        <Form.Item name="order_index" label="Thứ tự" rules={[{ required: true, type: 'number', min: 0, message: 'Nhập số không âm' }]}>
          <InputNumber min={0} precision={0} className="full-width" />
        </Form.Item>
        <Form.Item name="is_published" label="Công khai" valuePropName="checked"><Switch /></Form.Item>
      </div>
    </Form>
  );
}

export default function CoursesPage() {
  const { message } = AntApp.useApp();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form] = Form.useForm();

  async function loadCourses() {
    setLoading(true);
    try {
      const { data } = await api.get('/api/courses', { params: { include_unpublished: true } });
      setCourses(data.data);
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { loadCourses(); }, []);

  function showForm(course = null) {
    setEditing(course);
    form.setFieldsValue(course || { title: '', language_code: 'en', description: '', order_index: 0, is_published: false });
    setOpen(true);
  }

  async function saveCourse() {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (editing) await api.put(`/api/courses/${editing.id}`, values);
      else await api.post('/api/courses', values);
      message.success(editing ? 'Đã cập nhật khóa học' : 'Đã tạo khóa học');
      setOpen(false);
      loadCourses();
    } catch (error) {
      if (error?.errorFields) return;
      message.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function deleteCourse(course) {
    try {
      await api.delete(`/api/courses/${course.id}`);
      message.success('Đã xóa khóa học');
      loadCourses();
    } catch (error) {
      message.error(getErrorMessage(error));
    }
  }

  async function togglePublished(course, checked) {
    try {
      await api.put(`/api/courses/${course.id}`, { is_published: checked });
      message.success(checked ? 'Đã xuất bản khóa học' : 'Đã ẩn khóa học');
      loadCourses();
    } catch (error) {
      message.error(getErrorMessage(error));
    }
  }

  const columns = [
    { title: 'Khóa học', dataIndex: 'title', render: (title, course) => <div><Link to={`/courses/${course.id}`} className="table-link">{title}</Link><div className="muted">/{course.language_code}</div></div> },
    { title: 'Thứ tự', dataIndex: 'order_index', width: 100 },
    { title: 'Trạng thái', dataIndex: 'is_published', width: 140, render: (published, course) => (
      <div className="switch-cell"><Switch checked={Boolean(published)} onChange={(checked) => togglePublished(course, checked)} /><Tag color={published ? 'green' : 'default'}>{published ? 'Đã xuất bản' : 'Bản nháp'}</Tag></div>
    ) },
    { title: 'Cập nhật', dataIndex: 'updated_at', width: 150, render: (value) => value ? new Date(value).toLocaleDateString('vi-VN') : '—' },
    { title: '', key: 'actions', width: 120, align: 'right', render: (_, course) => (
      <div className="action-buttons">
        <Button type="text" icon={<EditOutlined />} onClick={() => showForm(course)} aria-label="Sửa khóa học" />
        <Popconfirm title="Xóa khóa học?" description="Các nội dung thuộc khóa học cũng có thể bị xóa." okText="Xóa" cancelText="Hủy" okButtonProps={{ danger: true }} onConfirm={() => deleteCourse(course)}>
          <Button danger type="text" icon={<DeleteOutlined />} aria-label="Xóa khóa học" />
        </Popconfirm>
      </div>
    ) },
  ];

  return (
    <>
      <PageTitle
        title="Khóa học"
        subtitle="Tạo chương trình học và quản lý nội dung theo từng khóa."
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => showForm()}>Thêm khóa học</Button>}
      />
      <div className="content-card table-card"><Table rowKey="id" columns={columns} dataSource={courses} loading={loading} pagination={{ pageSize: 10, showTotal: (total) => `${total} khóa học` }} /></div>
      <Modal title={editing ? 'Sửa khóa học' : 'Thêm khóa học'} open={open} onCancel={() => setOpen(false)} onOk={saveCourse} confirmLoading={saving} okText="Lưu" cancelText="Hủy" destroyOnClose>
        <CourseForm form={form} />
      </Modal>
    </>
  );
}
