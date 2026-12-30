import { useEffect, useMemo, useState } from 'react';
import { Archive, CalendarDays, Check, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useToast } from '../hooks/ToastContext';
import { Badge, Button, Drawer, EmptyState, FormField, PageHeader, Skeleton } from '../components/ui';

const metrics = {
  lessons_completed: 'Bài học hoàn thành',
  xp_earned: 'XP kiếm được',
  perfect_lessons: 'Bài đạt điểm tối đa',
  streak_days: 'Ngày streak',
  review_correct: 'Câu ôn đúng',
};

const chests = { bronze: 'Đồng', silver: 'Bạc', gold: 'Vàng' };
const emptyForm = {
  code: '', title: '', description: '', period: 'weekly',
  metric: 'lessons_completed', target: 1, chest: 'bronze', is_active: true,
};

export default function QuestsPage() {
  const toast = useToast();
  const [quests, setQuests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState('weekly');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  async function loadQuests(searchValue = search) {
    setLoading(true);
    try {
      const { data } = await api.get('/api/progress/quests', { params: searchValue ? { search: searchValue } : {} });
      setQuests(data.data || []);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadQuests(''); }, []);

  const filtered = useMemo(() => quests.filter((quest) =>
    quest.period === period
    && (!search.trim() || `${quest.code} ${quest.title} ${quest.description}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())),
  ), [quests, period, search]);

  function openDrawer(quest = null) {
    setEditing(quest);
    setForm(quest ? { ...quest, is_active: Boolean(quest.is_active) } : { ...emptyForm, period });
    setDrawerOpen(true);
  }

  async function saveQuest(event) {
    event.preventDefault();
    const body = {
      ...form,
      code: form.code.trim(),
      title: form.title.trim(),
      description: form.description.trim(),
      target: Number(form.target),
      is_active: Boolean(form.is_active),
    };
    if (!body.code || !body.title || !body.description || !Number.isInteger(body.target) || body.target < 1) {
      toast.error('Nhập mã, tiêu đề, mô tả và mục tiêu là số nguyên dương.');
      return;
    }
    setSaving(true);
    try {
      if (editing) await api.put(`/api/progress/quests/${editing.id}`, body);
      else await api.post('/api/progress/quests', body);
      toast.success(editing ? 'Đã cập nhật nhiệm vụ.' : 'Đã tạo nhiệm vụ.');
      setDrawerOpen(false);
      await loadQuests();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function removeQuest(quest) {
    if (!window.confirm(`Xóa nhiệm vụ “${quest.title}”? Dữ liệu tiến độ và lượt nhận rương của nhiệm vụ sẽ bị xóa.`)) return;
    try {
      await api.delete(`/api/progress/quests/${quest.id}`);
      toast.success('Đã xóa nhiệm vụ.');
      await loadQuests();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function toggleActive(quest) {
    try {
      await api.put(`/api/progress/quests/${quest.id}`, { is_active: !quest.is_active });
      toast.success(quest.is_active ? 'Đã tắt nhiệm vụ.' : 'Đã bật nhiệm vụ.');
      await loadQuests();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return <>
    <PageHeader eyebrow="THỬ THÁCH HỌC TẬP" title="Nhiệm vụ" subtitle="Quản lý nhiệm vụ tuần, tháng và thống kê rương người học đã nhận." action={<Button variant="primary" onClick={() => openDrawer()}><Plus size={16} />Thêm nhiệm vụ</Button>} />
    <div className="quest-summary">
      <div className="surface-card quest-summary-card"><CalendarDays size={18} /><div><strong>{quests.filter((item) => item.period === 'weekly').length}</strong><span>Nhiệm vụ tuần</span></div></div>
      <div className="surface-card quest-summary-card"><CalendarDays size={18} /><div><strong>{quests.filter((item) => item.period === 'monthly').length}</strong><span>Nhiệm vụ tháng</span></div></div>
      <div className="surface-card quest-summary-card"><Archive size={18} /><div><strong>{quests.filter((item) => item.is_active).length}</strong><span>Đang bật</span></div></div>
    </div>
    <section className="surface-card data-card">
      <div className="table-toolbar">
        <div><h2>Danh sách nhiệm vụ</h2><p>Thống kê hoàn thành và số rương đã nhận qua các kỳ.</p></div>
        <div className="toolbar-actions">
          <div className="period-tabs"><button className={period === 'weekly' ? 'period-tab-active' : ''} onClick={() => setPeriod('weekly')}>Tuần</button><button className={period === 'monthly' ? 'period-tab-active' : ''} onClick={() => setPeriod('monthly')}>Tháng</button></div>
          <label className="table-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm mã hoặc tên nhiệm vụ..." /></label>
        </div>
      </div>
      {loading ? <Skeleton rows={7} /> : filtered.length ? <div className="table-scroll"><table className="data-table quest-table"><thead><tr><th>Nhiệm vụ</th><th>Chỉ số / mục tiêu</th><th>Rương</th><th>Hoàn thành</th><th>Đã nhận</th><th>Trạng thái</th><th></th></tr></thead><tbody>
        {filtered.map((quest) => <tr key={quest.id}>
          <td className="quest-title-cell"><strong>{quest.title}</strong><small>{quest.description}</small><code>{quest.code}</code></td>
          <td>{metrics[quest.metric] || quest.metric}<small className="table-subtext">Mục tiêu: {quest.target.toLocaleString('vi-VN')}</small></td>
          <td><Badge tone={quest.chest === 'gold' ? 'yellow' : quest.chest === 'silver' ? 'neutral' : 'orange'}><Archive size={13} />{chests[quest.chest]}</Badge></td>
          <td><span className="quest-stat-value"><Users size={14} />{quest.completed_users.toLocaleString('vi-VN')}</span></td>
          <td><span className="quest-stat-value"><Check size={14} />{quest.claimed_chests.toLocaleString('vi-VN')}</span></td>
          <td><button className={`publish-toggle ${quest.is_active ? 'toggle-on' : ''}`} onClick={() => toggleActive(quest)} aria-label={quest.is_active ? 'Tắt nhiệm vụ' : 'Bật nhiệm vụ'} title={quest.is_active ? 'Đang bật' : 'Đang tắt'}><i /></button></td>
          <td><div className="row-actions"><button className="icon-button" title="Sửa nhiệm vụ" onClick={() => openDrawer(quest)}><Pencil size={15} /></button><button className="icon-button danger-hover" title="Xóa nhiệm vụ" onClick={() => removeQuest(quest)}><Trash2 size={15} /></button></div></td>
        </tr>)}
      </tbody></table></div> : <EmptyState icon={Archive} title="Chưa có nhiệm vụ" description="Tạo nhiệm vụ đầu tiên cho kỳ tuần hoặc tháng." action={<Button variant="primary" onClick={() => openDrawer()}><Plus size={15} />Thêm nhiệm vụ</Button>} />}
    </section>

    <Drawer open={drawerOpen} title={editing ? 'Chỉnh sửa nhiệm vụ' : 'Tạo nhiệm vụ'} onClose={() => setDrawerOpen(false)} footer={<><Button onClick={() => setDrawerOpen(false)}>Hủy</Button><Button variant="primary" loading={saving} onClick={saveQuest}>Lưu nhiệm vụ</Button></>}>
      <form className="form-stack" onSubmit={saveQuest}>
        <FormField label="Mã nhiệm vụ" hint="Mã duy nhất, không dùng dấu cách."><input className="form-input" maxLength={100} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} required /></FormField>
        <FormField label="Tên nhiệm vụ"><input className="form-input" maxLength={150} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required /></FormField>
        <FormField label="Mô tả"><textarea className="form-input" rows={3} maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required /></FormField>
        <div className="form-grid">
          <FormField label="Chu kỳ"><select className="form-input" value={form.period} onChange={(event) => setForm({ ...form, period: event.target.value })}><option value="weekly">Hàng tuần</option><option value="monthly">Hàng tháng</option></select></FormField>
          <FormField label="Chỉ số"><select className="form-input" value={form.metric} onChange={(event) => setForm({ ...form, metric: event.target.value })}>{Object.entries(metrics).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></FormField>
          <FormField label="Mục tiêu"><input className="form-input" type="number" min="1" step="1" value={form.target} onChange={(event) => setForm({ ...form, target: event.target.value })} required /></FormField>
          <FormField label="Loại rương"><select className="form-input" value={form.chest} onChange={(event) => setForm({ ...form, chest: event.target.value })}><option value="bronze">Đồng</option><option value="silver">Bạc</option><option value="gold">Vàng</option></select></FormField>
        </div>
        <label className="checkbox-field"><input type="checkbox" checked={Boolean(form.is_active)} onChange={(event) => setForm({ ...form, is_active: event.target.checked })} />Bật nhiệm vụ</label>
      </form>
    </Drawer>
  </>;
}
