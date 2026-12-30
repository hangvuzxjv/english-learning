import { useEffect, useState } from 'react';
import { Award, CalendarDays, Coins, Flame, Gem, Gift, Heart, LockKeyhole, ShieldCheck, Star, UnlockKeyhole, Zap } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useToast } from '../hooks/ToastContext';
import { Badge, Button, Drawer, EmptyState, FormField, Skeleton } from './ui';

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN');
}

function activityDates(rows) {
  const byDate = new Map(rows.map((item) => [item.date, item]));
  const days = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let offset = 29; offset >= 0; offset -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - offset);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    days.push({ key, item: byDate.get(key), isToday: offset === 0 });
  }
  return days;
}

export default function UserDetailDrawer({ user, onClose, onStatusChanged }) {
  const toast = useToast();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [granting, setGranting] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);
  const [grant, setGrant] = useState({ xp: 0, gems: 0, hearts: 0 });

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get(`/api/progress/users/${user.id}/overview`)
      .then(({ data }) => { if (active) setOverview(data.data); })
      .catch((error) => { if (active) toast.error(getErrorMessage(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user.id, toast]);

  async function submitGrant(event) {
    event.preventDefault();
    const values = Object.fromEntries(Object.entries(grant).map(([key, value]) => [key, Number(value || 0)]));
    if (!Object.values(values).some((value) => value > 0)) {
      toast.error('Nhập ít nhất một phần thưởng lớn hơn 0.');
      return;
    }
    if (!window.confirm(`Xác nhận tặng ${values.xp} XP, ${values.gems} kim cương và ${values.hearts} tim cho ${user.name || user.email}?`)) return;
    setGranting(true);
    try {
      await api.post(`/api/progress/users/${user.id}/grant`, values);
      toast.success('Đã tặng phần thưởng.');
      setGrant({ xp: 0, gems: 0, hearts: 0 });
      const { data } = await api.get(`/api/progress/users/${user.id}/overview`);
      setOverview(data.data);
      onStatusChanged();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setGranting(false);
    }
  }

  async function toggleStatus() {
    if (!window.confirm(`Xác nhận ${overview.user.is_active ? 'khóa' : 'mở khóa'} tài khoản ${overview.user.name || overview.user.email}?`)) return;
    setChangingStatus(true);
    try {
      const changed = await onStatusChanged(overview.user);
      if (!changed) return;
      const { data } = await api.get(`/api/progress/users/${user.id}/overview`);
      setOverview(data.data);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setChangingStatus(false);
    }
  }

  const stats = overview?.stats;
  const activity = overview?.activity || [];

  return <Drawer open={Boolean(user)} title="Hồ sơ học viên" wide onClose={onClose}>
    {loading ? <Skeleton rows={9} /> : overview ? <>
      <div className="drawer-user-identity">
        <span className="user-avatar user-avatar-large">{overview.user.avatar ? <img src={overview.user.avatar} alt="" /> : (overview.user.name || overview.user.email).charAt(0).toUpperCase()}</span>
        <div><h3>{overview.user.name || `Người dùng #${overview.user.id}`}</h3><p>{overview.user.email}</p><small>Tham gia {formatDate(overview.user.created_at)}</small></div>
        <Badge tone={overview.user.is_active ? 'green' : 'orange'}>{overview.user.is_active ? 'Đang hoạt động' : 'Đã khóa'}</Badge>
      </div>
      <div className="overview-stats">
        <OverviewStat icon={Zap} label="XP" value={stats.xp} tone="yellow" />
        <OverviewStat icon={Gem} label="Kim cương" value={stats.gems} tone="blue" />
        <OverviewStat icon={Heart} label="Tim" value={stats.hearts} tone="red" />
        <OverviewStat icon={Flame} label="Streak" value={`${stats.streak} ngày`} tone="orange" />
        <OverviewStat icon={ShieldCheck} label="Băng streak" value={stats.streak_freezes} tone="purple" />
      </div>
      <form className="grant-form surface-card" onSubmit={submitGrant}>
        <div className="drawer-section-heading"><div><h3>Tặng phần thưởng</h3><p>Tối đa 1.000 cho mỗi loại trong một lần.</p></div><Gift size={18} /></div>
        <div className="grant-fields">
          <FormField label="XP"><input className="form-input" type="number" min="0" max="1000" step="1" value={grant.xp} onChange={(event) => setGrant((current) => ({ ...current, xp: event.target.value }))} /></FormField>
          <FormField label="Kim cương"><input className="form-input" type="number" min="0" max="1000" step="1" value={grant.gems} onChange={(event) => setGrant((current) => ({ ...current, gems: event.target.value }))} /></FormField>
          <FormField label="Tim"><input className="form-input" type="number" min="0" max="1000" step="1" value={grant.hearts} onChange={(event) => setGrant((current) => ({ ...current, hearts: event.target.value }))} /></FormField>
        </div>
        <Button type="submit" variant="primary" loading={granting}><Gift size={15} />Xác nhận tặng</Button>
      </form>

      <section className="drawer-section">
        <div className="drawer-section-heading"><div><h3>Thành tựu</h3><p>{overview.achievements.length} thành tựu đã đạt</p></div><Award size={18} /></div>
        {overview.achievements.length ? <div className="overview-chip-list">{overview.achievements.map((item) => <span className="overview-chip" key={item.id}><Star size={14} />{item.title}</span>)}</div> : <p className="drawer-muted">Chưa đạt thành tựu nào.</p>}
      </section>

      <section className="drawer-section">
        <div className="drawer-section-heading"><div><h3>Tiến độ theo unit</h3><p>Các bài đã hoàn thành trên tổng số bài.</p></div><CalendarDays size={18} /></div>
        {overview.units.length ? <div className="unit-progress-list">{overview.units.map((unit) => {
          const percent = unit.lessons_total ? Math.round(unit.lessons_completed * 100 / unit.lessons_total) : 0;
          return <div className="unit-progress-row" key={unit.unit_id}><div><strong>{unit.unit_title}</strong><small>{unit.course_title} · {unit.lessons_completed}/{unit.lessons_total} bài</small></div><span className="progress-track"><i style={{ width: `${percent}%` }} /></span><b>{percent}%</b></div>;
        })}</div> : <EmptyState title="Chưa có unit" description="Tiến độ sẽ xuất hiện khi khóa học có nội dung." />}
      </section>

      <section className="drawer-section">
        <div className="drawer-section-heading"><div><h3>Hoạt động 30 ngày</h3><p>{activity.reduce((sum, item) => sum + item.xp_earned, 0).toLocaleString('vi-VN')} XP trong tháng</p></div><CalendarDays size={18} /></div>
        <div className="activity-calendar" aria-label="Lịch hoạt động 30 ngày">{activityDates(activity).map(({ key, item, isToday }) => <span key={key} title={`${key}: ${item ? `${item.xp_earned} XP, ${item.lessons_completed} bài` : 'Chưa học'}`} className={`${item ? 'activity-day-active' : ''} ${isToday ? 'activity-day-today' : ''}`} />)}</div>
        <div className="calendar-legend"><span>Chưa học</span><i /> <span>Đã học</span></div>
      </section>

      <section className="drawer-section">
        <div className="drawer-section-heading"><div><h3>Nhiệm vụ hiện tại</h3><p>Tiến độ tuần và tháng này.</p></div><Gift size={18} /></div>
        {overview.quests.length ? <div className="overview-quest-list">{overview.quests.map((quest) => <div className="overview-quest" key={`${quest.period}-${quest.id}`}><div><Badge tone={quest.period === 'weekly' ? 'blue' : 'purple'}>{quest.period === 'weekly' ? 'Tuần' : 'Tháng'}</Badge><strong>{quest.title}</strong></div><span>{Math.min(quest.progress, quest.target)}/{quest.target}</span></div>)}</div> : <p className="drawer-muted">Chưa có nhiệm vụ đang hoạt động.</p>}
      </section>

      {overview.user.role !== 'admin' && <Button variant={overview.user.is_active ? 'danger' : 'primary'} loading={changingStatus} onClick={toggleStatus}>{overview.user.is_active ? <><LockKeyhole size={15} />Khóa tài khoản</> : <><UnlockKeyhole size={15} />Mở khóa tài khoản</>}</Button>}
    </> : <EmptyState error title="Không tải được hồ sơ" description="Thử đóng ngăn này và mở lại để tải dữ liệu." />}
  </Drawer>;
}

function OverviewStat({ icon: Icon, label, value, tone }) {
  return <div className="overview-stat"><span className={`metric-icon metric-${tone}`}><Icon size={17} /></span><small>{label}</small><strong>{Number.isFinite(Number(value)) ? Number(value).toLocaleString('vi-VN') : value}</strong></div>;
}
