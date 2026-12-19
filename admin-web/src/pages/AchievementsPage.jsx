import { useEffect, useState } from 'react';
import { Award, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useToast } from '../hooks/ToastContext';
import { Badge, Button, EmptyState, FormField, Modal, PageHeader, Skeleton } from '../components/ui';

export default function AchievementsPage() {
  const toast = useToast();
  const [achievements, setAchievements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', title: '', description: '' });

  async function loadAchievements() {
    setLoading(true);
    try {
      const { data } = await api.get('/api/progress/achievements');
      setAchievements(data.data || []);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void loadAchievements(); }, []);

  function showForm(item = null) {
    setEditing(item);
    setForm(item ? { name: item.name, title: item.title || item.name, description: item.description } : { name: '', title: '', description: '' });
    setOpen(true);
  }

  async function save(event) {
    event.preventDefault();
    if (!form.name.trim() || !form.title.trim() || !form.description.trim()) return toast.error('Vui lòng nhập mã, tiêu đề và mô tả thành tựu.');
    setSaving(true);
    try {
      if (editing) await api.put(`/api/progress/achievements/${editing.id}`, form);
      else await api.post('/api/progress/achievements', form);
      toast.success(editing ? 'Đã cập nhật thành tựu.' : 'Đã tạo thành tựu.');
      setOpen(false);
      await loadAchievements();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function remove(item) {
    if (!window.confirm(`Xóa thành tựu “${item.title || item.name}”?\n\nThành tựu đã cấp cũng sẽ bị gỡ khỏi người dùng.`)) return;
    try {
      await api.delete(`/api/progress/achievements/${item.id}`);
      toast.success('Đã xóa thành tựu.');
      await loadAchievements();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return <>
    <PageHeader eyebrow="ĐỘNG LỰC HỌC TẬP" title="Thành tựu" subtitle="Tạo phần thưởng và mục tiêu giúp người học duy trì động lực." action={<Button variant="primary" onClick={() => showForm()}><Plus size={16} />Thêm thành tựu</Button>} />
    <section className="surface-card data-card">
      <div className="table-toolbar"><div><h2>Danh sách thành tựu</h2><p>{achievements.length} thành tựu đã thiết lập</p></div><Badge tone="yellow"><Award size={14} />Thành tích học tập</Badge></div>
      {loading ? <Skeleton rows={6} /> : achievements.length ? <div className="achievement-grid">{achievements.map((item, index) => <article className="achievement-card" key={item.id}><div className={`achievement-medal medal-${index % 5}`}><Award size={22} /></div><div className="achievement-copy"><Badge tone="neutral">{item.name}</Badge><h3>{item.title || item.name}</h3><p>{item.description}</p></div><div className="row-actions"><button className="icon-button" title="Sửa thành tựu" onClick={() => showForm(item)}><Pencil size={16} /></button><button className="icon-button danger-hover" title="Xóa thành tựu" onClick={() => remove(item)}><Trash2 size={16} /></button></div></article>)}</div> : <EmptyState icon={Award} title="Chưa có thành tựu" description="Tạo thành tựu đầu tiên để khuyến khích người học." action={<Button variant="primary" onClick={() => showForm()}><Plus size={16} />Thêm thành tựu</Button>} />}
    </section>
    <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Chỉnh sửa thành tựu' : 'Tạo thành tựu mới'} footer={<><Button onClick={() => setOpen(false)}>Hủy</Button><Button variant="primary" loading={saving} onClick={save}>Lưu thành tựu</Button></>}>
      <form className="form-stack" onSubmit={save}><FormField label="Mã thành tựu" hint="Mã định danh ổn định, ví dụ: first_lesson"><input className="form-input" maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required disabled={Boolean(editing)} /></FormField><FormField label="Tên hiển thị"><input className="form-input" maxLength={100} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Bước khởi đầu" required /></FormField><FormField label="Mô tả"><textarea className="form-input" maxLength={500} rows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required /></FormField></form>
    </Modal>
  </>;
}
