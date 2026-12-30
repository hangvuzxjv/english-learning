import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, ChevronDown, CircleHelp, Download, Headphones, Link2, Pencil, Plus, Search, Trash2, Type } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { api, getErrorMessage } from '../services/api';
import { useToast } from '../hooks/ToastContext';
import { Badge, Button, EmptyState, FormField, Modal, PageHeader, Skeleton } from '../components/ui';
import { downloadCsv } from '../utils/csv';

const questionTypes = [
  { value: 'multiple_choice', label: 'Trắc nghiệm', icon: Check },
  { value: 'fill_blank', label: 'Điền vào chỗ trống', icon: Type },
  { value: 'matching', label: 'Ghép cặp', icon: Link2 },
  { value: 'listening', label: 'Nghe (TTS)', icon: Headphones },
];

function optionFor(type, index) {
  return type === 'matching'
    ? { match_left: '', match_right: '', order_index: index }
    : { option_text: '', is_correct: index === 0, order_index: index };
}

function toPayload(option, type, index) {
  return type === 'matching'
    ? { match_left: option.match_left?.trim(), match_right: option.match_right?.trim(), order_index: index }
    : { option_text: option.option_text?.trim(), is_correct: Boolean(option.is_correct), order_index: index };
}

export default function QuestionsPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const requestedLessonId = useRef(params.get('lessonId'));
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState(params.get('courseId') || '');
  const [course, setCourse] = useState(null);
  const [lessonId, setLessonId] = useState('');
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({});
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.get('/api/courses', { params: { include_unpublished: true } })
      .then(({ data }) => { setCourses(data.data || []); setCourseId((current) => current || data.data?.[0]?.id || ''); })
      .catch((error) => toast.error(getErrorMessage(error)))
      .finally(() => setLoadingCourses(false));
  }, [toast]);

  useEffect(() => {
    if (!courseId) return;
    let active = true;
    setCourse(null);
    setLessonId('');
    api.get(`/api/courses/${courseId}`).then(({ data }) => {
      if (!active) return;
      setCourse(data.data);
      const firstLesson = data.data.units?.flatMap((unit) => unit.lessons || [])[0];
      const matchingLesson = data.data.units?.flatMap((unit) => unit.lessons || []).find((lesson) => String(lesson.id) === requestedLessonId.current);
      setLessonId(matchingLesson?.id || firstLesson?.id || '');
    }).catch((error) => { if (active) toast.error(getErrorMessage(error)); });
    return () => { active = false; };
  }, [courseId, toast]);

  useEffect(() => {
    if (!lessonId) { setQuestions([]); return; }
    let active = true;
    setLoading(true);
    api.get('/api/learning/questions', { params: { lesson_id: lessonId } }).then(({ data }) => {
      if (active) setQuestions(data.data || []);
    }).catch((error) => { if (active) toast.error(getErrorMessage(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [lessonId, toast]);

  const lessons = useMemo(() => course?.units?.flatMap((unit) => (unit.lessons || []).map((lesson) => ({ ...lesson, unitTitle: unit.title }))) || [], [course]);
  const filteredQuestions = questions.filter((item) => item.question_text.toLocaleLowerCase().includes(search.toLocaleLowerCase()));

  useEffect(() => {
    const targetQuestionId = params.get('questionId');
    if (!targetQuestionId || !questions.length) return;
    const targetQuestion = questions.find((question) => String(question.id) === targetQuestionId);
    if (targetQuestion) {
      openForm(targetQuestion);
      setParams({}, { replace: true });
    }
  }, [questions, params, setParams]);

  function openForm(question = null) {
    setEditing(question);
    const type = question?.type || 'multiple_choice';
    setForm(question ? {
      question_text: question.question_text,
      type,
      explanation: question.explanation || '',
      audio_text: question.audio_text || '',
      order_index: question.order_index || 0,
      options: (question.options || []).map((option) => ({ ...option, is_correct: Boolean(option.is_correct) })),
    } : {
      question_text: '',
      type,
      explanation: '',
      audio_text: '',
      order_index: questions.length,
      options: [optionFor(type, 0), optionFor(type, 1)],
    });
    setOpen(true);
  }

  function changeType(type) {
    setForm((current) => ({ ...current, type, options: [optionFor(type, 0), optionFor(type, 1)] }));
  }

  function updateOption(index, updates) {
    setForm((current) => ({ ...current, options: current.options.map((option, i) => i === index ? { ...option, ...updates } : option) }));
  }

  async function syncOptions(questionId, oldQuestion, values) {
    const nextOptions = values.options || [];
    const oldOptions = oldQuestion?.options || [];
    if (!oldQuestion || oldQuestion.type !== values.type) {
      await Promise.all(oldOptions.map((option) => api.delete(`/api/learning/options/${option.id}`)));
      await Promise.all(nextOptions.map((option, index) => api.post(`/api/learning/questions/${questionId}/options`, toPayload(option, values.type, index))));
      return;
    }
    const retainedIds = new Set(nextOptions.filter((option) => option.id).map((option) => String(option.id)));
    await Promise.all(oldOptions.filter((option) => !retainedIds.has(String(option.id))).map((option) => api.delete(`/api/learning/options/${option.id}`)));
    await Promise.all(nextOptions.map((option, index) => {
      const payload = toPayload(option, values.type, index);
      return option.id ? api.put(`/api/learning/options/${option.id}`, payload) : api.post(`/api/learning/questions/${questionId}/options`, payload);
    }));
  }

  async function saveQuestion(event) {
    event.preventDefault();
    const values = form;
    if (!values.question_text?.trim() || !lessonId) return toast.error('Chọn bài học và nhập nội dung câu hỏi.');
    if (!Number.isInteger(Number(values.order_index)) || Number(values.order_index) < 0) return toast.error('Thứ tự phải là số nguyên không âm.');
    if (values.type === 'listening' && !values.audio_text?.trim()) return toast.error('Câu hỏi nghe cần có văn bản audio.');
    if (!values.options?.length || values.options.some((option) => values.type === 'matching' ? !option.match_left?.trim() || !option.match_right?.trim() : !option.option_text?.trim())) return toast.error('Vui lòng nhập đầy đủ các đáp án.');
    if (values.type === 'multiple_choice' && (values.options.length < 2 || values.options.filter((option) => option.is_correct).length !== 1)) return toast.error('Trắc nghiệm cần ít nhất 2 lựa chọn và đúng chính xác 1 đáp án.');
    if (['fill_blank', 'listening'].includes(values.type) && !values.options.some((option) => option.is_correct)) return toast.error('Đánh dấu ít nhất một đáp án đúng.');
    if (values.type === 'matching') {
      const left = values.options.map((option) => option.match_left.trim().toLocaleLowerCase());
      const right = values.options.map((option) => option.match_right.trim().toLocaleLowerCase());
      if (new Set(left).size !== left.length || new Set(right).size !== right.length) return toast.error('Các vế trái và phải phải khác nhau.');
    }
    setSaving(true);
    try {
      const payload = { lesson_id: lessonId, question_text: values.question_text.trim(), type: values.type, explanation: values.explanation || null, audio_text: values.type === 'listening' ? values.audio_text : null, order_index: Number(values.order_index || 0) };
      if (editing) {
        await api.put(`/api/learning/questions/${editing.id}`, payload);
        await syncOptions(editing.id, editing, values);
      } else {
        await api.post('/api/learning/questions', { ...payload, options: values.options.map((option, index) => toPayload(option, values.type, index)) });
      }
      toast.success(editing ? 'Đã cập nhật câu hỏi.' : 'Đã tạo câu hỏi.');
      setOpen(false);
      const { data } = await api.get('/api/learning/questions', { params: { lesson_id: lessonId } });
      setQuestions(data.data || []);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function deleteQuestion(question) {
    if (!window.confirm(`Xóa câu hỏi “${question.question_text}”?`)) return;
    try {
      await api.delete(`/api/learning/questions/${question.id}`);
      setQuestions((items) => items.filter((item) => item.id !== question.id));
      toast.success('Đã xóa câu hỏi.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  function exportQuestions() {
    downloadCsv('english-learning-questions.csv',
      ['ID', 'Nội dung', 'Loại', 'Bài học ID', 'Giải thích', 'Văn bản nghe', 'Đáp án đúng', 'Lựa chọn'],
      filteredQuestions.map((question) => {
        const correct = question.type === 'matching'
          ? (question.options || []).filter((option) => option.match_left && option.match_right).map((option) => `${option.match_left} => ${option.match_right}`).join(' | ')
          : (question.options || []).filter((option) => option.is_correct).map((option) => option.option_text).join(' | ');
        return [
          question.id, question.question_text, question.type, question.lesson_id,
          question.explanation, question.audio_text, correct,
          (question.options || []).map((option) => option.option_text || `${option.match_left} => ${option.match_right}`).join(' | '),
        ];
      }));
  }

  const typeLabel = (type) => questionTypes.find((item) => item.value === type)?.label || type;

  return <>
    <PageHeader eyebrow="BIÊN SOẠN NỘI DUNG" title="Câu hỏi" subtitle="Tạo bài tập tương tác và kiểm tra kiến thức người học." />
    <section className="surface-card selector-panel">
      <FormField label="Khóa học"><div className="select-wrap"><BookOpen size={16} /><select value={courseId} disabled={loadingCourses} onChange={(event) => setCourseId(event.target.value)}><option value="">Chọn khóa học</option>{courses.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select><ChevronDown size={16} /></div></FormField>
      <FormField label="Bài học"><div className="select-wrap"><BookOpen size={16} /><select value={lessonId} disabled={!lessons.length} onChange={(event) => setLessonId(event.target.value)}><option value="">Chọn bài học</option>{lessons.map((item) => <option key={item.id} value={item.id}>{item.unitTitle} / {item.title}</option>)}</select><ChevronDown size={16} /></div></FormField>
      <Button variant="primary" disabled={!lessonId} onClick={() => openForm()}><Plus size={16} />Thêm câu hỏi</Button>
    </section>
    <section className="surface-card data-card">
      <div className="table-toolbar"><div><h2>Danh sách câu hỏi</h2><p>{questions.length} câu hỏi · {lessons.find((item) => String(item.id) === String(lessonId))?.title || 'Chọn một bài học'}</p></div><div className="toolbar-actions"><label className="table-search"><Search size={16} /><input placeholder="Tìm câu hỏi..." value={search} onChange={(event) => setSearch(event.target.value)} /></label><Button onClick={exportQuestions} disabled={!filteredQuestions.length}><Download size={15} />Xuất CSV</Button></div></div>
      {loading ? <Skeleton rows={6} /> : filteredQuestions.length ? <div className="question-list">{filteredQuestions.map((question, index) => {
        const type = questionTypes.find((item) => item.value === question.type);
        const TypeIcon = type?.icon || CircleHelp;
        const correct = question.type === 'matching' ? (question.options || []).map((option) => `${option.match_left} ↔ ${option.match_right}`).join(' · ') : (question.options || []).filter((option) => option.is_correct).map((option) => option.option_text).join(', ');
        return <article className="question-row" key={question.id}><span className="question-index">{String(index + 1).padStart(2, '0')}</span><div className="question-content"><h3>{question.question_text}</h3><div className="question-meta"><Badge tone={question.type === 'listening' ? 'purple' : question.type === 'matching' ? 'orange' : 'blue'}><TypeIcon size={13} />{typeLabel(question.type)}</Badge><span>{question.options?.length || 0} đáp án</span><span>Thứ tự {question.order_index}</span></div><p className="correct-answer"><Check size={14} />{correct || 'Chưa thiết lập đáp án đúng'}</p></div><div className="row-actions"><button className="icon-button" title="Sửa câu hỏi" onClick={() => openForm(question)}><Pencil size={16} /></button><button className="icon-button danger-hover" title="Xóa câu hỏi" onClick={() => deleteQuestion(question)}><Trash2 size={16} /></button></div></article>;
      })}</div> : <EmptyState icon={CircleHelp} title={search ? 'Không tìm thấy câu hỏi' : 'Bài học chưa có câu hỏi'} description={search ? 'Thử từ khóa tìm kiếm khác.' : 'Thêm câu hỏi đầu tiên cho bài học này.'} action={lessonId && !search && <Button variant="primary" onClick={() => openForm()}><Plus size={16} />Thêm câu hỏi</Button>} />}
    </section>

    <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Chỉnh sửa câu hỏi' : 'Tạo câu hỏi'} wide footer={<><Button onClick={() => setOpen(false)}>Hủy</Button><Button variant="primary" loading={saving} onClick={saveQuestion}>Lưu câu hỏi</Button></>}>
      <form className="form-stack" onSubmit={saveQuestion}>
        <FormField label="Nội dung câu hỏi"><textarea className="form-input" rows={3} value={form.question_text || ''} onChange={(event) => setForm({ ...form, question_text: event.target.value })} required /></FormField>
        <div className="form-grid"><FormField label="Loại câu hỏi"><select className="form-input" value={form.type} onChange={(event) => changeType(event.target.value)}>{questionTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}</select></FormField><FormField label="Thứ tự"><input className="form-input" type="number" min="0" value={form.order_index ?? 0} onChange={(event) => setForm({ ...form, order_index: Number(event.target.value) })} /></FormField></div>
        {form.type === 'listening' && <FormField label="Văn bản đọc bằng TTS"><textarea className="form-input" rows={2} value={form.audio_text || ''} onChange={(event) => setForm({ ...form, audio_text: event.target.value })} required /></FormField>}
        <FormField label="Giải thích đáp án"><textarea className="form-input" rows={2} value={form.explanation || ''} onChange={(event) => setForm({ ...form, explanation: event.target.value })} /></FormField>
        <div className="options-heading"><div><strong>Đáp án</strong><small>Đánh dấu đáp án đúng để hệ thống chấm điểm.</small></div><Button onClick={() => setForm((current) => ({ ...current, options: [...current.options, optionFor(current.type, current.options.length)] }))}><Plus size={15} />Thêm đáp án</Button></div>
        <div className="option-list">{(form.options || []).map((option, index) => <div className="option-editor" key={option.id || index}><span className="option-number">{index + 1}</span>{form.type === 'matching' ? <><input className="form-input" placeholder="Vế trái" value={option.match_left || ''} onChange={(event) => updateOption(index, { match_left: event.target.value })} /><span className="matching-arrow">↔</span><input className="form-input" placeholder="Vế phải" value={option.match_right || ''} onChange={(event) => updateOption(index, { match_right: event.target.value })} /></> : <><input className="form-input" placeholder="Nội dung đáp án" value={option.option_text || ''} onChange={(event) => updateOption(index, { option_text: event.target.value })} /><label className="correct-checkbox"><input type={form.type === 'multiple_choice' ? 'radio' : 'checkbox'} name="correct-answer" checked={Boolean(option.is_correct)} onChange={() => form.type === 'multiple_choice' ? setForm((current) => ({ ...current, options: current.options.map((item, i) => ({ ...item, is_correct: i === index })) })) : updateOption(index, { is_correct: !option.is_correct })} />Đúng</label></>}<button type="button" className="icon-button danger-hover" aria-label="Xóa đáp án" onClick={() => setForm((current) => ({ ...current, options: current.options.filter((_, i) => i !== index) }))}><Trash2 size={16} /></button></div>)}</div>
      </form>
    </Modal>
  </>;
}
