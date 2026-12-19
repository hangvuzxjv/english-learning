import { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { api, getErrorMessage } from '../services/api';
import { useToast } from '../hooks/ToastContext';
import { Badge, Button, EmptyState, FormField, Modal, PageHeader, Skeleton } from '../components/ui';

export default function CourseDetailPage() {
  const { courseId } = useParams();
  const toast = useToast();
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [kind, setKind] = useState('unit');
  const [editing, setEditing] = useState(null);
  const [parentUnit, setParentUnit] = useState(null);
  const [draftOrders, setDraftOrders] = useState({});
  const [form, setForm] = useState({});

  async function loadCourse() {
    setLoading(true);
    try {
      const { data } = await api.get(`/api/courses/${courseId}`);
      setCourse(data.data);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void loadCourse(); }, [courseId]);

  function showForm(nextKind, record = null, unit = null) {
    setKind(nextKind);
    setEditing(record);
    setParentUnit(unit);
    setForm(record ? { ...record, is_published: Boolean(record.is_published) } : { title: '', order_index: nextKind === 'unit' ? course?.units?.length || 0 : unit?.lessons?.length || 0, is_published: false });
    setOpen(true);
  }

  async function saveContent(event) {
    event?.preventDefault();
    if (!form.title?.trim()) return toast.error('Vui lòng nhập tên nội dung.');
    if (!Number.isInteger(Number(form.order_index)) || Number(form.order_index) < 0) return toast.error('Thứ tự phải là số nguyên không âm.');
    setSaving(true);
    try {
      if (kind === 'unit') {
        if (editing) await api.put(`/api/courses/units/${editing.id}`, form);
        else await api.post(`/api/courses/${courseId}/units`, form);
      } else if (editing) {
        await api.put(`/api/courses/lessons/${editing.id}`, form);
      } else {
        await api.post(`/api/courses/units/${parentUnit.id}/lessons`, form);
      }
      toast.success(`${editing ? 'Đã cập nhật' : 'Đã thêm'} ${kind === 'unit' ? 'unit' : 'bài học'}.`);
      setOpen(false);
      await loadCourse();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function removeContent(type, item) {
    const label = type === 'unit' ? 'unit' : 'bài học';
    if (!window.confirm(`Xóa ${label} “${item.title}”?${type === 'unit' ? '\n\nBài học trong unit cũng sẽ bị xóa.' : ''}`)) return;
    try {
      await api.delete(type === 'unit' ? `/api/courses/units/${item.id}` : `/api/courses/lessons/${item.id}`);
      toast.success(`Đã xóa ${label}.`);
      await loadCourse();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function updateLessonOrder(lesson, value) {
    try {
      await api.put(`/api/courses/lessons/${lesson.id}`, { order_index: Number(value) });
      setDraftOrders((orders) => ({ ...orders, [lesson.id]: undefined }));
      await loadCourse();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  const units = course?.units || [];
  const lessonCount = units.reduce((sum, unit) => sum + (unit.lessons?.length || 0), 0);

  return <>
    <PageHeader eyebrow="NỘI DUNG KHÓA HỌC" title={course?.title || 'Chi tiết khóa học'} subtitle={course ? `${course.language_code} · ${course.description || 'Chưa có mô tả'}` : 'Quản lý các unit và bài học trong khóa.'} action={<Link className="button button-secondary" to="/courses"><ArrowLeft size={16} />Danh sách khóa</Link>} />
    <div className="detail-summary surface-card"><div className="detail-summary-icon"><BookOpen size={22} /></div><div><strong>{course?.title || 'Đang tải khóa học'}</strong><small>{course?.language_code || 'en'} · Nội dung được sắp xếp theo thứ tự</small></div><div className="detail-summary-counts"><span><b>{units.length}</b> unit</span><span><b>{lessonCount}</b> bài học</span><Badge tone={course?.is_published ? 'green' : 'neutral'}>{course?.is_published ? 'Đã xuất bản' : 'Bản nháp'}</Badge></div></div>
    <div className="section-title-row"><div><h2>Cấu trúc khóa học</h2><p>Thay đổi thứ tự bằng cách cập nhật chỉ số trên từng bài.</p></div><Button variant="primary" onClick={() => showForm('unit')}><Plus size={16} />Thêm unit</Button></div>
    {loading ? <div className="surface-card"><Skeleton rows={8} /></div> : units.length ? <div className="unit-list">{units.map((unit, unitIndex) => <section key={unit.id} className="unit-block surface-card">
      <header className="unit-header"><div className="unit-number">{String(unitIndex + 1).padStart(2, '0')}</div><div className="unit-heading"><h3>{unit.title}</h3><span>{unit.lessons?.length || 0} bài học · Thứ tự {unit.order_index}</span></div><Badge tone={unit.is_published ? 'green' : 'neutral'}>{unit.is_published ? 'Đã xuất bản' : 'Bản nháp'}</Badge><div className="row-actions"><button className="icon-button" title="Thêm bài học" onClick={() => showForm('lesson', null, unit)}><Plus size={16} /></button><button className="icon-button" title="Sửa unit" onClick={() => showForm('unit', unit)}><Pencil size={16} /></button><button className="icon-button danger-hover" title="Xóa unit" onClick={() => removeContent('unit', unit)}><Trash2 size={16} /></button></div></header>
      {unit.lessons?.length ? <div className="lesson-list">{unit.lessons.map((lesson, index) => <div key={lesson.id} className="lesson-row"><div className="lesson-grip"><span>{String(index + 1).padStart(2, '0')}</span></div><div className="lesson-info"><strong>{lesson.title}</strong><small>ID {lesson.id}</small></div><input className="order-input" aria-label="Thứ tự bài học" type="number" min="0" value={draftOrders[lesson.id] ?? lesson.order_index} onChange={(event) => setDraftOrders((orders) => ({ ...orders, [lesson.id]: event.target.value }))} onBlur={(event) => { if (Number(event.target.value) !== Number(lesson.order_index)) void updateLessonOrder(lesson, event.target.value); }} /><Badge tone={lesson.is_published ? 'green' : 'neutral'}>{lesson.is_published ? 'Đã xuất bản' : 'Bản nháp'}</Badge><div className="row-actions"><button className="icon-button" title="Sửa bài học" onClick={() => showForm('lesson', lesson, unit)}><Pencil size={16} /></button><button className="icon-button danger-hover" title="Xóa bài học" onClick={() => removeContent('lesson', lesson)}><Trash2 size={16} /></button></div></div>)}</div> : <EmptyState title="Unit chưa có bài học" description="Thêm bài học để xây dựng lộ trình." action={<Button onClick={() => showForm('lesson', null, unit)}><Plus size={16} />Thêm bài học</Button>} />}
    </section>)}</div> : <div className="surface-card"><EmptyState icon={BookOpen} title="Khóa học chưa có unit" description="Thêm unit đầu tiên để bắt đầu sắp xếp nội dung." action={<Button variant="primary" onClick={() => showForm('unit')}><Plus size={16} />Thêm unit</Button>} /></div>}

    <Modal open={open} onClose={() => setOpen(false)} title={`${editing ? 'Chỉnh sửa' : 'Thêm'} ${kind === 'unit' ? 'unit' : 'bài học'}`} footer={<><Button onClick={() => setOpen(false)}>Hủy</Button><Button variant="primary" loading={saving} onClick={saveContent}>Lưu nội dung</Button></>}>
      <form className="form-stack" onSubmit={saveContent}><FormField label={kind === 'unit' ? 'Tên unit' : 'Tên bài học'}><input className="form-input" maxLength={150} value={form.title || ''} onChange={(event) => setForm({ ...form, title: event.target.value })} required /></FormField><div className="form-grid"><FormField label="Thứ tự"><input className="form-input" type="number" min="0" value={form.order_index ?? 0} onChange={(event) => setForm({ ...form, order_index: Number(event.target.value) })} /></FormField><FormField label="Trạng thái"><label className="checkbox-field"><input type="checkbox" checked={Boolean(form.is_published)} onChange={(event) => setForm({ ...form, is_published: event.target.checked })} />Xuất bản công khai</label></FormField></div></form>
    </Modal>
  </>;
}
