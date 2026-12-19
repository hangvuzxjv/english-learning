import { useEffect, useState } from 'react';
import { ArrowUpRight, BookOpen, Check, Globe2, Layers3, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, getErrorMessage } from '../services/api';
import { useToast } from '../hooks/ToastContext';
import { Badge, Button, EmptyState, FormField, Modal, PageHeader, Skeleton } from '../components/ui';

const covers = ['cover-mint', 'cover-blue', 'cover-peach', 'cover-purple', 'cover-lime'];

export default function CoursesPage() {
  const toast = useToast();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({});

  async function loadCourses() {
    setLoading(true);
    try {
      const { data } = await api.get('/api/courses', { params: { include_unpublished: true } });
      const enrichedCourses = await Promise.all((data.data || []).map(async (course) => {
        const detailResponse = await api.get(`/api/courses/${course.id}`);
        const units = detailResponse.data.data.units || [];
        const lessons = units.flatMap((unit) => unit.lessons || []);
        const questionLists = await Promise.all(lessons.map((lesson) => api.get('/api/learning/questions', { params: { lesson_id: lesson.id } })));
        return {
          ...course,
          units,
          question_count: questionLists.reduce((sum, response) => sum + (response.data.data?.length || 0), 0),
        };
      }));
      setCourses(enrichedCourses);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void loadCourses(); }, []);

  function showForm(course = null) {
    setEditing(course);
    setForm(course ? { ...course, is_published: Boolean(course.is_published) } : { title: '', language_code: 'en', description: '', order_index: courses.length, is_published: false });
    setOpen(true);
  }

  async function saveCourse(event) {
    event.preventDefault();
    if (!form.title?.trim() || !form.language_code?.trim()) return toast.error('Vui lòng nhập tên khóa học và mã ngôn ngữ.');
    if (!/^[a-zA-Z]{2,10}(?:-[a-zA-Z0-9]{2,8})*$/.test(form.language_code.trim())) return toast.error('Mã ngôn ngữ không hợp lệ. Ví dụ: en hoặc en-US.');
    if (!Number.isInteger(Number(form.order_index)) || Number(form.order_index) < 0) return toast.error('Thứ tự phải là số nguyên không âm.');
    setSaving(true);
    try {
      if (editing) await api.put(`/api/courses/${editing.id}`, form);
      else await api.post('/api/courses', form);
      toast.success(editing ? 'Đã cập nhật khóa học.' : 'Đã tạo khóa học.');
      setOpen(false);
      await loadCourses();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function removeCourse(course) {
    if (!window.confirm(`Xóa khóa học “${course.title}”?\n\nNội dung thuộc khóa học cũng có thể bị xóa.`)) return;
    try {
      await api.delete(`/api/courses/${course.id}`);
      toast.success('Đã xóa khóa học.');
      await loadCourses();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function togglePublished(course) {
    try {
      await api.put(`/api/courses/${course.id}`, { is_published: !course.is_published });
      toast.success(course.is_published ? 'Đã chuyển khóa học sang bản nháp.' : 'Đã xuất bản khóa học.');
      await loadCourses();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return <>
    <PageHeader eyebrow="NỘI DUNG HỌC TẬP" title="Khóa học" subtitle="Xây dựng lộ trình học tiếng Anh theo từng chủ đề." action={<Button variant="primary" onClick={() => showForm()}><Plus size={17} />Thêm khóa học</Button>} />
    {loading ? <div className="course-grid">{Array.from({ length: 3 }, (_, i) => <div key={i} className="surface-card course-skeleton"><Skeleton rows={5} /></div>)}</div> : courses.length ? <div className="course-grid">
      {courses.map((course, index) => {
        const units = course.units || [];
        const lessons = units.flatMap((unit) => unit.lessons || []);
        const questions = lessons.reduce((sum, lesson) => sum + Number(lesson.question_count || 0), 0);
        return <article className="course-card surface-card" key={course.id}>
          <div className={`course-cover ${covers[index % covers.length]}`}><span className="cover-orb cover-orb-one" /><span className="cover-orb cover-orb-two" /><span className="cover-label"><Globe2 size={15} />{course.language_code || 'en'}</span><div className="cover-book"><BookOpen size={42} strokeWidth={1.4} /></div><div className="cover-index">{String(index + 1).padStart(2, '0')}</div></div>
          <div className="course-card-body">
            <div className="course-title-line"><h2>{course.title}</h2><Badge tone={course.is_published ? 'green' : 'neutral'}>{course.is_published ? 'Đã xuất bản' : 'Bản nháp'}</Badge></div>
            <p className="course-description">{course.description || 'Chưa có mô tả cho khóa học này.'}</p>
            <div className="course-counts"><span><Layers3 size={15} />{units.length || '—'} unit</span><span><BookOpen size={15} />{lessons.length || '—'} bài học</span><span><Check size={15} />{questions || '—'} câu hỏi</span></div>
            <div className="course-card-actions"><Link className="button button-primary" to={`/courses/${course.id}`}>Quản lý nội dung <ArrowUpRight size={16} /></Link><button className="icon-button" title="Sửa khóa học" onClick={() => showForm(course)}><Pencil size={16} /></button><button className="icon-button danger-hover" title="Xóa khóa học" onClick={() => removeCourse(course)}><Trash2 size={16} /></button><button className={`publish-toggle ${course.is_published ? 'toggle-on' : ''}`} onClick={() => togglePublished(course)} aria-label={course.is_published ? 'Ẩn khóa học' : 'Xuất bản khóa học'}><i /></button></div>
          </div>
        </article>;
      })}
    </div> : <div className="surface-card"><EmptyState icon={BookOpen} title="Chưa có khóa học" description="Tạo khóa học đầu tiên để bắt đầu xây dựng nội dung." action={<Button variant="primary" onClick={() => showForm()}><Plus size={16} />Thêm khóa học</Button>} /></div>}

    <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Chỉnh sửa khóa học' : 'Tạo khóa học mới'} footer={<><Button onClick={() => setOpen(false)}>Hủy</Button><Button variant="primary" loading={saving} onClick={saveCourse}>Lưu khóa học</Button></>}>
      <form className="form-stack" onSubmit={saveCourse}>
        <FormField label="Tên khóa học"><input className="form-input" maxLength={150} value={form.title || ''} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Ví dụ: Tiếng Anh giao tiếp" required /></FormField>
        <FormField label="Mã ngôn ngữ" hint="Ví dụ: en hoặc en-US"><input className="form-input" value={form.language_code || ''} onChange={(event) => setForm({ ...form, language_code: event.target.value })} required /></FormField>
        <FormField label="Mô tả"><textarea className="form-input" rows={3} maxLength={2000} value={form.description || ''} onChange={(event) => setForm({ ...form, description: event.target.value })} /></FormField>
        <div className="form-grid"><FormField label="Thứ tự"><input className="form-input" type="number" min="0" value={form.order_index ?? 0} onChange={(event) => setForm({ ...form, order_index: Number(event.target.value) })} /></FormField><FormField label="Trạng thái"><label className="checkbox-field"><input type="checkbox" checked={Boolean(form.is_published)} onChange={(event) => setForm({ ...form, is_published: event.target.checked })} />Xuất bản công khai</label></FormField></div>
      </form>
    </Modal>
  </>;
}
