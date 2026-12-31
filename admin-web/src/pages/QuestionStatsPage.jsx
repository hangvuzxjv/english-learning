import { useEffect, useState } from 'react';
import { AlertTriangle, BookOpen, CircleHelp } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useNavigate } from 'react-router-dom';
import { api, getErrorMessage } from '../services/api';
import { useToast } from '../hooks/ToastContext';
import { Badge, EmptyState, PageHeader, Skeleton } from '../components/ui';

const tooltipStyle = {
  contentStyle: { borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)' },
  labelStyle: { color: 'var(--muted)' },
};

export default function QuestionStatsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ top_wrong_questions: [], lesson_accuracy: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.get('/api/learning/stats/questions')
      .then(({ data }) => { if (active) setStats(data.data); })
      .catch((error) => { if (active) toast.error(getErrorMessage(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [toast]);

  function editQuestion(question) {
    const query = new URLSearchParams({
      courseId: String(question.course_id),
      lessonId: String(question.lesson_id),
      questionId: String(question.question_id),
    });
    navigate(`/questions?${query.toString()}`);
  }

  const chartData = stats.top_wrong_questions.map((question) => ({
    ...question,
    short_text: question.question_text.length > 32 ? `${question.question_text.slice(0, 29)}…` : question.question_text,
  }));

  return <>
    <PageHeader eyebrow="PHÂN TÍCH HỌC TẬP" title="Thống kê câu hỏi" subtitle="Theo dõi câu hỏi người học thường trả lời sai và độ chính xác từng bài." />
    {loading ? <div className="dashboard-grid"><section className="surface-card chart-card"><Skeleton rows={6} /></section><section className="surface-card chart-card"><Skeleton rows={6} /></section></div> : <>
      <div className="dashboard-grid">
        <section className="surface-card chart-card">
          <div className="card-heading"><div><h2>Top câu sai nhiều</h2><p>Tối đa 10 câu hỏi có ít nhất một lượt sai.</p></div><AlertTriangle size={18} className="metric-orange-text" /></div>
          {chartData.length ? <div className="chart-frame question-stat-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 10 }}><CartesianGrid stroke="var(--chart-grid)" horizontal={false} /><XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 13 }} allowDecimals={false} /><YAxis type="category" dataKey="short_text" width={140} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 13 }} /><Tooltip {...tooltipStyle} formatter={(value) => [`${value} lượt sai`, 'Sai']} /><Bar dataKey="wrong_count" name="Lượt sai" radius={[0, 5, 5, 0]}>{chartData.map((item) => <Cell key={item.question_id} fill="#f28b57" />)}</Bar></BarChart></ResponsiveContainer></div> : <EmptyState icon={CircleHelp} title="Chưa có lượt trả lời" description="Thống kê sẽ xuất hiện khi người học làm bài." />}
        </section>
        <section className="surface-card table-card question-accuracy-card">
          <div className="card-heading"><div><h2>Độ chính xác từng bài</h2><p>Tỷ lệ câu trả lời đúng trên tất cả lượt làm.</p></div><BookOpen size={18} className="muted-icon" /></div>
          {stats.lesson_accuracy.length ? <div className="lesson-accuracy-list">{stats.lesson_accuracy.map((lesson) => <div className="lesson-accuracy-row" key={lesson.lesson_id}><div><strong>{lesson.lesson_title}</strong><small>{lesson.course_title} · {lesson.unit_title}</small></div><span className="accuracy-track"><i style={{ width: `${lesson.accuracy}%` }} /></span><Badge tone={lesson.accuracy >= 80 ? 'green' : lesson.accuracy >= 50 ? 'yellow' : 'orange'}>{lesson.accuracy}%</Badge></div>)}</div> : <EmptyState icon={BookOpen} title="Chưa có bài học" />}
        </section>
      </div>
      <section className="surface-card data-card question-stats-table">
        <div className="table-toolbar"><div><h2>Câu hỏi cần chú ý</h2><p>Chọn câu hỏi để mở trình chỉnh sửa.</p></div></div>
        {stats.top_wrong_questions.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Câu hỏi</th><th>Bài học</th><th>Lượt sai</th><th>Tỷ lệ sai</th><th></th></tr></thead><tbody>
          {stats.top_wrong_questions.map((question) => <tr key={question.question_id}><td><button className="question-stat-link" onClick={() => editQuestion(question)}>{question.question_text}</button><small className="table-subtext">ID #{question.question_id}</small></td><td>{question.course_title} / {question.lesson_title}</td><td>{question.wrong_count} / {question.attempts}</td><td><Badge tone={question.wrong_rate >= 50 ? 'orange' : 'yellow'}>{question.wrong_rate}% sai</Badge></td><td><button className="button button-secondary" onClick={() => editQuestion(question)}>Chỉnh sửa</button></td></tr>)}
        </tbody></table></div> : <EmptyState icon={CircleHelp} title="Chưa có dữ liệu sai" description="Hiện chưa ghi nhận câu trả lời sai." />}
      </section>
    </>}
  </>;
}
