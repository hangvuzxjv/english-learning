import { useEffect, useMemo, useState } from 'react';
import { Activity, Archive, ArrowDownRight, ArrowUpRight, BookOpen, CircleCheck, Flame, Gem, Library, Star, Users } from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { api, getErrorMessage } from '../services/api';
import { useToast } from '../hooks/ToastContext';
import { Badge, EmptyState, PageHeader, Skeleton } from '../components/ui';

const chartTooltip = { contentStyle: { borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)' }, labelStyle: { color: 'var(--muted)' } };

function MetricCard({ label, value, note, icon: Icon, tone, trend, suffix = '' }) {
  const hasTrend = trend !== null && trend !== undefined;
  const Trend = hasTrend && trend < 0 ? ArrowDownRight : ArrowUpRight;
  const formatted = value === null || value === undefined
    ? '—'
    : typeof value === 'string'
      ? value
      : Number(value).toLocaleString('vi-VN');
  return <article className="metric-card">
    <div className="metric-top">
      <div className={`metric-icon metric-${tone}`}><Icon size={20} /></div>
      <div className="metric-note">
        {hasTrend && <span className="metric-trend"><Trend size={15} />{trend < 0 ? 'Giảm' : 'Tăng'} {Math.abs(Number(trend)).toLocaleString('vi-VN')}</span>}
        <span className="metric-note-detail">{note}</span>
      </div>
    </div>
    <div className="metric-label">{label}</div>
    <div className="metric-value">{formatted}{suffix}</div>
  </article>;
}

function ChartCard({ title, subtitle, children, className = '' }) {
  return <section className={`surface-card chart-card ${className}`}><div className="card-heading"><div><h2>{title}</h2><p>{subtitle}</p></div><button className="chart-menu" aria-label="Tùy chọn biểu đồ">···</button></div>{children}</section>;
}

export default function DashboardPage() {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [series, setSeries] = useState([]);
  const [leaders, setLeaders] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [totalCourses, setTotalCourses] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [statsResponse, seriesResponse, leaderboardResponse, usersResponse, coursesResponse] = await Promise.all([
          api.get('/api/progress/stats'),
          api.get('/api/progress/stats/timeseries', { params: { days: 14 } }),
          api.get('/api/progress/leaderboard', { params: { period: 'all' } }),
          api.get('/api/auth/users', { params: { page: 1, limit: 100 } }),
          api.get('/api/courses', { params: { include_unpublished: true } }),
        ]);
        if (!active) return;
        const firstPage = usersResponse.data.data;
        const remainingPages = Array.from({ length: Math.max(0, firstPage.pagination.totalPages - 1) }, (_, index) => index + 2);
        const otherUserPages = await Promise.all(remainingPages.map((page) => api.get('/api/auth/users', { params: { page, limit: 100 } })));
        if (!active) return;
        const users = [...(firstPage.users || []), ...otherUserPages.flatMap((response) => response.data.data.users || [])];
        const adminIds = new Set(users.filter((item) => item.role === 'admin').map((item) => String(item.id)));
        setStats(statsResponse.data.data);
        setSeries(seriesResponse.data.data || []);
        setLeaders((leaderboardResponse.data.data.top || []).filter((item) => !adminIds.has(String(item.id))).slice(0, 5));
        setRecentActivity(statsResponse.data.data.recent_activity || []);
        setTotalCourses((coursesResponse.data.data || []).length);
      } catch (error) {
        if (active) {
          setLoadError(true);
          toast.error(getErrorMessage(error));
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [toast]);

  const formattedSeries = useMemo(() => series.map((item) => ({
    ...item,
    label: new Date(`${item.date}T00:00:00`).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
  })), [series]);
  const totalNewUsers = series.reduce((sum, item) => sum + Number(item.new_users || 0), 0);
  const totalCompleted = series.reduce((sum, item) => sum + Number(item.completed_lessons || 0), 0);
  const todayLabel = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()).toLocaleUpperCase('vi-VN');

  return <>
    <PageHeader eyebrow={todayLabel} title="Tổng quan" subtitle="Theo dõi tiến độ học tập và hoạt động toàn nền tảng." />
    {loading ? <><div className="metrics-grid">{Array.from({ length: 8 }, (_, i) => <div key={i} className="surface-card metric-skeleton"><Skeleton rows={2} /></div>)}</div><div className="dashboard-grid"><div className="surface-card"><Skeleton rows={6} /></div><div className="surface-card"><Skeleton rows={6} /></div></div></> : loadError || !stats ? <EmptyState title="Không tải được số liệu" description="Hãy thử tải lại trang sau ít phút." error /> : <>
      <div className="metrics-grid">
        <MetricCard label="Người dùng" value={stats.total_users} note="trong 14 ngày" icon={Users} tone="green" trend={totalNewUsers} />
        <MetricCard label="Bài hoàn thành" value={stats.completed_lessons} note="trong 14 ngày" icon={BookOpen} tone="blue" trend={totalCompleted} />
        <MetricCard label="Hoạt động 7 ngày" value={stats.active_users_7_days} note="người dùng hoạt động" icon={Flame} tone="orange" />
        <MetricCard label="Tổng XP" value={stats.total_xp} note="Tích lũy toàn hệ thống" icon={Star} tone="yellow" />
        <MetricCard label="Kim cương đã phát" value={stats.gems_distributed} note="Tổng đã cấp" icon={Gem} tone="blue" />
        <MetricCard label="Tỷ lệ hoàn thành bài" value={stats.lesson_completion_rate} suffix="%" note="Trên các bài đã thử" icon={CircleCheck} tone="green" />
        <MetricCard label="Rương mở · 7 ngày" value={stats.chests_opened_7_days} note="Rương nhiệm vụ và rương kỳ" icon={Archive} tone="purple" />
        <MetricCard label="Khóa học" value={totalCourses} note="Tổng số khóa học" icon={Library} tone="orange" />
      </div>
      <div className="dashboard-grid">
        <ChartCard title="Tăng trưởng 14 ngày" subtitle="Người dùng mới và bài học hoàn thành">
          {formattedSeries.length ? <div className="chart-frame"><ResponsiveContainer width="100%" height="100%"><LineChart data={formattedSeries} margin={{ top: 10, right: 12, bottom: 0, left: -20 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 13 }} minTickGap={24} /><YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 13 }} /><Tooltip {...chartTooltip} /><Line type="monotone" dataKey="new_users" name="Người dùng mới" stroke="#58CC02" strokeWidth={3} dot={false} activeDot={{ r: 5 }} /><Line type="monotone" dataKey="completed_lessons" name="Bài hoàn thành" stroke="#6b8cff" strokeWidth={3} dot={false} activeDot={{ r: 5 }} /></LineChart></ResponsiveContainer></div> : <EmptyState title="Chưa có hoạt động" /> }
          <div className="chart-legend"><span><i className="legend-dot green" />Người dùng mới</span><span><i className="legend-dot blue" />Bài hoàn thành</span></div>
        </ChartCard>
        <ChartCard title="Người học hoạt động" subtitle="Số người hoàn thành bài theo ngày trong 14 ngày">
          {formattedSeries.length ? <div className="chart-frame"><ResponsiveContainer width="100%" height="100%"><BarChart data={formattedSeries} margin={{ top: 10, right: 8, bottom: 0, left: -20 }}><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 13 }} minTickGap={24} /><YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 13 }} /><Tooltip {...chartTooltip} /><Bar dataKey="active_users" name="Người học hoạt động" radius={[6, 6, 0, 0]}>{formattedSeries.map((item) => <Cell key={item.date} fill="#58CC02" fillOpacity={item.active_users ? 0.85 : 0.22} />)}</Bar></BarChart></ResponsiveContainer></div> : <EmptyState title="Chưa có hoạt động" /> }
          <div className="chart-footer"><span><i className="legend-dot green" />Người dùng hoạt động</span><Badge tone="green">14 ngày</Badge></div>
        </ChartCard>
      </div>
      <div className="dashboard-grid lower-grid">
        <section className="surface-card table-card"><div className="card-heading"><div><h2>Học viên nổi bật</h2><p>Bảng xếp hạng XP toàn thời gian · không gồm quản trị viên</p></div><span className="subtle-link">Top 5</span></div>
          {leaders.length ? <div className="leader-list">{leaders.map((person, index) => <div key={person.id} className="leader-row"><span className={`leader-rank leader-rank-${index + 1}`}>{String(index + 1).padStart(2, '0')}</span><span className="user-avatar">{(person.name || '?').charAt(0).toUpperCase()}</span><div className="leader-person"><strong>{person.name || `Người dùng #${person.id}`}</strong><small>Học viên</small></div><span className="xp-value"><Star size={15} fill="currentColor" />{Number(person.xp).toLocaleString('vi-VN')} XP</span></div>)}</div> : <EmptyState title="Chưa có học viên" description="Bảng xếp hạng sẽ hiện khi người học tích lũy XP." /> }
        </section>
        <section className="surface-card table-card"><div className="card-heading"><div><h2>Hoạt động gần đây</h2><p>Bài học hoàn thành, thành tựu đạt được và người dùng mới</p></div><Activity size={18} className="muted-icon" /></div>
          {recentActivity.length ? <div className="activity-list">{recentActivity.map((item, index) => <div key={`${item.type}-${item.user_id}-${item.occurred_at}`} className="activity-row"><span className={`activity-avatar activity-${index % 4}`}>{(item.user_name || '?').charAt(0).toUpperCase()}</span><div className="activity-copy"><strong>{item.user_name || `Người dùng #${item.user_id}`}</strong><span>{item.summary}</span></div><time>{formatDate(item.occurred_at)}</time></div>)}</div> : <EmptyState title="Chưa có hoạt động" /> }
        </section>
      </div>
    </>}
  </>;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN', { day: '2-digit', month: 'short' });
}
