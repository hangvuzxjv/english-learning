import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftOutlined, DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { App as AntApp, Button, Form, Input, InputNumber, Modal, Popconfirm, Switch, Table, Tag } from 'antd';
import PageTitle from '../components/PageTitle';
import { api, getErrorMessage } from '../services/api';

function ContentForm({ form, kind }) {
  return (
    <Form form={form} layout="vertical" initialValues={{ order_index: 0, is_published: false }}>
      <Form.Item name="title" label={kind === 'unit' ? 'Tên unit' : 'Tên bài học'} rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập tên' }, { max: 150 }]}>
        <Input />
      </Form.Item>
      <div className="form-grid">
        <Form.Item name="order_index" label="Thứ tự" rules={[{ required: true, type: 'number', min: 0, message: 'Nhập số không âm' }]}>
          <InputNumber min={0} precision={0} className="full-width" />
        </Form.Item>
        <Form.Item name="is_published" label="Công khai" valuePropName="checked"><Switch /></Form.Item>
      </div>
    </Form>
  );
}

export default function CourseDetailPage() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { message } = AntApp.useApp();
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [kind, setKind] = useState('unit');
  const [editing, setEditing] = useState(null);
  const [parentUnit, setParentUnit] = useState(null);
  const [form] = Form.useForm();

  async function loadCourse() {
    setLoading(true);
    try {
      const { data } = await api.get(`/api/courses/${courseId}`);
      setCourse(data.data);
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { loadCourse(); }, [courseId]);

  function showForm(nextKind, record = null, unit = null) {
    setKind(nextKind);
    setEditing(record);
    setParentUnit(unit);
    form.setFieldsValue(record
      ? { ...record, is_published: Boolean(record.is_published) }
      : { title: '', order_index: 0, is_published: false });
    setModalOpen(true);
  }

  async function saveContent() {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (kind === 'unit') {
        if (editing) await api.put(`/api/courses/units/${editing.id}`, values);
        else await api.post(`/api/courses/${courseId}/units`, values);
      } else if (editing) {
        await api.put(`/api/courses/lessons/${editing.id}`, values);
      } else {
        await api.post(`/api/courses/units/${parentUnit.id}/lessons`, values);
      }
      message.success(`${editing ? 'Đã cập nhật' : 'Đã thêm'} ${kind === 'unit' ? 'unit' : 'bài học'}`);
      setModalOpen(false);
      loadCourse();
    } catch (error) {
      if (error?.errorFields) return;
      message.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function removeContent(type, id) {
    try {
      await api.delete(type === 'unit' ? `/api/courses/units/${id}` : `/api/courses/lessons/${id}`);
      message.success(`Đã xóa ${type === 'unit' ? 'unit' : 'bài học'}`);
      loadCourse();
    } catch (error) {
      message.error(getErrorMessage(error));
    }
  }

  const lessonColumns = [
    { title: 'Bài học', dataIndex: 'title', render: (title, lesson) => <div><b>{title}</b><div className="muted">ID: {lesson.id}</div></div> },
    { title: 'Thứ tự', dataIndex: 'order_index', width: 100 },
    { title: 'Trạng thái', dataIndex: 'is_published', width: 140, render: (published) => <Tag color={published ? 'green' : 'default'}>{published ? 'Đã xuất bản' : 'Bản nháp'}</Tag> },
    { title: '', key: 'actions', width: 110, align: 'right', render: (_, lesson) => (
      <div className="action-buttons">
        <Button type="text" icon={<EditOutlined />} onClick={() => showForm('lesson', lesson)} aria-label="Sửa bài học" />
        <Popconfirm title="Xóa bài học?" okText="Xóa" cancelText="Hủy" okButtonProps={{ danger: true }} onConfirm={() => removeContent('lesson', lesson.id)}>
          <Button danger type="text" icon={<DeleteOutlined />} aria-label="Xóa bài học" />
        </Popconfirm>
      </div>
    ) },
  ];

  const unitColumns = [
    { title: 'Unit', dataIndex: 'title', render: (title, unit) => <div><b>{title}</b><div className="muted">Thứ tự: {unit.order_index} · ID: {unit.id}</div></div> },
    { title: 'Trạng thái', dataIndex: 'is_published', width: 140, render: (published) => <Tag color={published ? 'green' : 'default'}>{published ? 'Đã xuất bản' : 'Bản nháp'}</Tag> },
    { title: 'Bài học', dataIndex: 'lessons', width: 100, render: (lessons) => lessons?.length || 0 },
    { title: '', key: 'actions', width: 160, align: 'right', render: (_, unit) => (
      <div className="action-buttons">
        <Button type="text" icon={<PlusOutlined />} onClick={() => showForm('lesson', null, unit)} aria-label="Thêm bài học" />
        <Button type="text" icon={<EditOutlined />} onClick={() => showForm('unit', unit)} aria-label="Sửa unit" />
        <Popconfirm title="Xóa unit?" description="Bài học trong unit cũng sẽ bị xóa." okText="Xóa" cancelText="Hủy" okButtonProps={{ danger: true }} onConfirm={() => removeContent('unit', unit.id)}>
          <Button danger type="text" icon={<DeleteOutlined />} aria-label="Xóa unit" />
        </Popconfirm>
      </div>
    ) },
  ];

  return (
    <>
      <PageTitle
        title={course?.title || 'Chi tiết khóa học'}
        subtitle={course ? `${course.language_code} · ${course.description || 'Chưa có mô tả'}` : 'Quản lý unit và bài học theo thứ tự.'}
        extra={<Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/courses')}>Danh sách khóa</Button>}
      />
      <div className="section-heading">
        <div><h2>Nội dung khóa học</h2><p>Sắp xếp nội dung bằng trường thứ tự ở từng mục.</p></div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => showForm('unit')}>Thêm unit</Button>
      </div>
      {course?.units?.length ? course.units.map((unit) => (
        <section className="unit-card" key={unit.id}>
          <Table
            rowKey="id"
            columns={unitColumns}
            dataSource={[unit]}
            showHeader={false}
            pagination={false}
            loading={loading}
            className="unit-summary-table"
          />
          <Table
            rowKey="id"
            columns={lessonColumns}
            dataSource={unit.lessons || []}
            pagination={false}
            size="small"
            locale={{ emptyText: 'Chưa có bài học trong unit này' }}
          />
        </section>
      )) : (
        <div className="content-card empty-state">{loading ? 'Đang tải nội dung…' : 'Khóa học chưa có unit nào.'}</div>
      )}
      <Modal
        title={`${editing ? 'Sửa' : 'Thêm'} ${kind === 'unit' ? 'unit' : 'bài học'}`}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={saveContent}
        confirmLoading={saving}
        okText="Lưu"
        cancelText="Hủy"
        destroyOnClose
      >
        <ContentForm form={form} kind={kind} />
      </Modal>
    </>
  );
}
