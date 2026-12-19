import { useEffect, useState } from 'react';
import {
  App as AntApp,
  Button,
  Checkbox,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Radio,
  Select,
  Table,
  Tag,
} from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import PageTitle from '../components/PageTitle';
import { api, getErrorMessage } from '../services/api';

const questionTypes = [
  { value: 'multiple_choice', label: 'Trắc nghiệm' },
  { value: 'fill_blank', label: 'Điền vào chỗ trống' },
  { value: 'matching', label: 'Ghép cặp' },
  { value: 'listening', label: 'Nghe (TTS)' },
];

function QuestionForm({ form, type, editing }) {
  const currentType = Form.useWatch('type', form) || type;
  const currentOptions = Form.useWatch('options', form) || [];
  const correctIndex = currentOptions.findIndex((option) => option?.is_correct);
  return (
    <Form form={form} layout="vertical">
      <Form.Item name="question_text" label="Nội dung câu hỏi" rules={[{ required: true, whitespace: true, message: 'Nhập nội dung câu hỏi' }]}>
        <Input.TextArea rows={3} />
      </Form.Item>
      <Form.Item name="type" label="Loại câu hỏi" rules={[{ required: true }]}>
        <Select options={questionTypes} />
      </Form.Item>
      {currentType === 'listening' && (
        <Form.Item name="audio_text" label="Văn bản đọc bằng TTS" rules={[{ required: true, whitespace: true, message: 'Câu hỏi nghe cần có audio_text' }]}>
          <Input.TextArea rows={2} placeholder="Văn bản sẽ được đọc cho người học" />
        </Form.Item>
      )}
      <Form.Item name="explanation" label="Giải thích đáp án"><Input.TextArea rows={2} /></Form.Item>
      <Form.Item name="order_index" label="Thứ tự" rules={[{ required: true, type: 'number', min: 0 }]}>
        <InputNumber min={0} precision={0} className="full-width" />
      </Form.Item>
      <div className="options-heading">
        <div><b>Đáp án</b><span>Đánh dấu đáp án đúng để hệ thống chấm điểm.</span></div>
        <Button type="dashed" onClick={() => {
          const options = form.getFieldValue('options') || [];
          form.setFieldsValue({ options: [...options, currentType === 'matching' ? { match_left: '', match_right: '', order_index: options.length } : { option_text: '', is_correct: false, order_index: options.length }] });
        }}>Thêm đáp án</Button>
      </div>
      <Form.List name="options">
        {(fields, { remove }) => (
          <div className="option-list">
            {fields.map((field, index) => (
              <div className="option-row" key={field.key}>
                <span className="option-number">{index + 1}</span>
                {currentType === 'matching' ? (
                  <div className="matching-fields">
                    <Form.Item name={[field.name, 'match_left']} rules={[{ required: true, whitespace: true, message: 'Nhập vế trái' }]}>
                      <Input placeholder="Vế trái" />
                    </Form.Item>
                    <span className="matching-arrow">↔</span>
                    <Form.Item name={[field.name, 'match_right']} rules={[{ required: true, whitespace: true, message: 'Nhập vế phải' }]}>
                      <Input placeholder="Vế phải" />
                    </Form.Item>
                  </div>
                ) : (
                  <>
                    <Form.Item name={[field.name, 'option_text']} rules={[{ required: true, whitespace: true, message: 'Nhập nội dung đáp án' }]}>
                      <Input placeholder="Nội dung đáp án" />
                    </Form.Item>
                    {currentType === 'multiple_choice'
                      ? <Radio checked={correctIndex === index} onChange={() => {
                        const options = form.getFieldValue('options') || [];
                        form.setFieldsValue({ options: options.map((option, optionIndex) => ({ ...option, is_correct: optionIndex === index })) });
                      }}>Đúng</Radio>
                      : <Form.Item name={[field.name, 'is_correct']} valuePropName="checked"><Checkbox>Đúng</Checkbox></Form.Item>}
                  </>
                )}
                <Button type="text" danger icon={<DeleteOutlined />} onClick={() => remove(field.name)} aria-label="Xóa đáp án" />
              </div>
            ))}
          </div>
        )}
      </Form.List>
      {editing && <div className="form-hint">Các đáp án cũ sẽ được đồng bộ khi lưu câu hỏi.</div>}
    </Form>
  );
}

function makeOptionPayload(option, type, orderIndex) {
  if (type === 'matching') {
    return { match_left: option.match_left?.trim(), match_right: option.match_right?.trim(), order_index: orderIndex };
  }
  return {
    option_text: option.option_text?.trim(),
    is_correct: Boolean(option.is_correct),
    order_index: orderIndex,
  };
}

export default function QuestionsPage() {
  const { message } = AntApp.useApp();
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState();
  const [course, setCourse] = useState(null);
  const [lessonId, setLessonId] = useState();
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form] = Form.useForm();

  useEffect(() => {
    async function loadCourses() {
      try {
        const { data } = await api.get('/api/courses', { params: { include_unpublished: true } });
        setCourses(data.data);
        if (data.data.length) setCourseId(data.data[0].id);
      } catch (error) {
        message.error(getErrorMessage(error));
      }
    }
    loadCourses();
  }, []);

  useEffect(() => {
    if (!courseId) return;
    let active = true;
    async function loadCourse() {
      setCourse(null);
      setLessonId(undefined);
      try {
        const { data } = await api.get(`/api/courses/${courseId}`);
        if (active) {
          setCourse(data.data);
          const firstLesson = data.data.units?.flatMap((unit) => unit.lessons || [])[0];
          setLessonId(firstLesson?.id);
        }
      } catch (error) {
        if (active) message.error(getErrorMessage(error));
      }
    }
    loadCourse();
    return () => { active = false; };
  }, [courseId]);

  useEffect(() => {
    if (!lessonId) {
      setQuestions([]);
      return;
    }
    let active = true;
    async function loadQuestions() {
      setLoading(true);
      try {
        const { data } = await api.get('/api/learning/questions', { params: { lesson_id: lessonId } });
        if (active) setQuestions(data.data);
      } catch (error) {
        if (active) message.error(getErrorMessage(error));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadQuestions();
    return () => { active = false; };
  }, [lessonId]);

  function openForm(question = null) {
    setEditing(question);
    form.setFieldsValue(question ? {
      question_text: question.question_text,
      type: question.type,
      explanation: question.explanation || '',
      audio_text: question.audio_text || '',
      order_index: question.order_index || 0,
      options: (question.options || []).map((option) => ({
        ...option,
        option_text: option.option_text || '',
        is_correct: Boolean(option.is_correct),
        order_index: option.order_index || 0,
      })),
    } : {
      question_text: '',
      type: 'multiple_choice',
      explanation: '',
      audio_text: '',
      order_index: questions.length,
      options: [
        { option_text: '', is_correct: true, order_index: 0 },
        { option_text: '', is_correct: false, order_index: 1 },
      ],
    });
    setModalOpen(true);
  }

  async function syncOptions(questionId, oldQuestion, values) {
    const newOptions = values.options || [];
    const oldOptions = oldQuestion?.options || [];
    if (!oldQuestion || oldQuestion.type !== values.type) {
      await Promise.all(oldOptions.map((option) => api.delete(`/api/learning/options/${option.id}`)));
      await Promise.all(newOptions.map((option, index) => api.post(
        `/api/learning/questions/${questionId}/options`,
        makeOptionPayload(option, values.type, index),
      )));
      return;
    }

    const retainedIds = new Set(newOptions.filter((option) => option.id).map((option) => String(option.id)));
    await Promise.all(oldOptions.filter((option) => !retainedIds.has(String(option.id)))
      .map((option) => api.delete(`/api/learning/options/${option.id}`)));
    await Promise.all(newOptions.map((option, index) => {
      const payload = makeOptionPayload(option, values.type, index);
      return option.id
        ? api.put(`/api/learning/options/${option.id}`, payload)
        : api.post(`/api/learning/questions/${questionId}/options`, payload);
    }));
  }

  async function saveQuestion() {
    try {
      const values = await form.validateFields();
      if (!lessonId) {
        message.error('Vui lòng chọn bài học');
        return;
      }
      if (!values.options?.length) {
        message.error('Câu hỏi cần có ít nhất một đáp án');
        return;
      }
      if (values.type === 'multiple_choice' && (values.options.length < 2 || values.options.filter((option) => option.is_correct).length !== 1)) {
        message.error('Trắc nghiệm cần ít nhất 2 lựa chọn và đúng chính xác 1 đáp án');
        return;
      }
      if (['fill_blank', 'listening'].includes(values.type) && !values.options.some((option) => option.is_correct)) {
        message.error('Đánh dấu ít nhất một đáp án đúng');
        return;
      }
      if (values.type === 'matching') {
        const left = values.options.map((option) => option.match_left.trim().toLocaleLowerCase());
        const right = values.options.map((option) => option.match_right.trim().toLocaleLowerCase());
        if (new Set(left).size !== left.length || new Set(right).size !== right.length) {
          message.error('Các vế trái và phải của cặp ghép phải khác nhau');
          return;
        }
      }

      setSaving(true);
      const questionPayload = {
        lesson_id: lessonId,
        question_text: values.question_text.trim(),
        type: values.type,
        explanation: values.explanation || null,
        audio_text: values.type === 'listening' ? values.audio_text : null,
        order_index: values.order_index,
      };
      if (!editing) {
        await api.post('/api/learning/questions', {
          ...questionPayload,
          options: values.options.map((option, index) => makeOptionPayload(option, values.type, index)),
        });
      } else {
        await api.put(`/api/learning/questions/${editing.id}`, questionPayload);
        await syncOptions(editing.id, editing, values);
      }
      message.success(editing ? 'Đã cập nhật câu hỏi' : 'Đã tạo câu hỏi');
      setModalOpen(false);
      const { data } = await api.get('/api/learning/questions', { params: { lesson_id: lessonId } });
      setQuestions(data.data);
    } catch (error) {
      if (error?.errorFields) return;
      message.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function deleteQuestion(question) {
    try {
      await api.delete(`/api/learning/questions/${question.id}`);
      message.success('Đã xóa câu hỏi');
      setQuestions((current) => current.filter((item) => item.id !== question.id));
    } catch (error) {
      message.error(getErrorMessage(error));
    }
  }

  const lessons = course?.units?.flatMap((unit) => (unit.lessons || []).map((lesson) => ({
    value: lesson.id,
    label: `${unit.title} / ${lesson.title}`,
  }))) || [];
  const columns = [
    { title: 'Câu hỏi', dataIndex: 'question_text', render: (text, record) => <div><b>{text}</b><div className="muted">{record.options?.length || 0} đáp án · Thứ tự {record.order_index}</div></div> },
    { title: 'Loại', dataIndex: 'type', width: 180, render: (type) => <Tag color="blue">{questionTypes.find((item) => item.value === type)?.label || type}</Tag> },
    { title: 'Đáp án đúng', dataIndex: 'options', render: (options, record) => record.type === 'matching'
      ? options?.map((option) => `${option.match_left} ↔ ${option.match_right}`).join(' · ')
      : options?.filter((option) => option.is_correct).map((option) => option.option_text).join(', ') || '—' },
    { title: '', key: 'actions', width: 110, align: 'right', render: (_, question) => (
      <div className="action-buttons">
        <Button type="text" icon={<EditOutlined />} onClick={() => openForm(question)} aria-label="Sửa câu hỏi" />
        <Popconfirm title="Xóa câu hỏi?" okText="Xóa" cancelText="Hủy" okButtonProps={{ danger: true }} onConfirm={() => deleteQuestion(question)}>
          <Button danger type="text" icon={<DeleteOutlined />} aria-label="Xóa câu hỏi" />
        </Popconfirm>
      </div>
    ) },
  ];

  return (
    <>
      <PageTitle title="Câu hỏi" subtitle="Soạn câu hỏi, đáp án và giải thích cho từng bài học." />
      <div className="selector-bar content-card">
        <label>Khóa học
          <Select value={courseId} options={courses.map((item) => ({ value: item.id, label: item.title }))} onChange={setCourseId} placeholder="Chọn khóa học" />
        </label>
        <label>Bài học
          <Select value={lessonId} options={lessons} onChange={setLessonId} placeholder="Chọn bài học" disabled={!lessons.length} />
        </label>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openForm()} disabled={!lessonId}>Thêm câu hỏi</Button>
      </div>
      <div className="content-card table-card">
        <Table rowKey="id" columns={columns} dataSource={questions} loading={loading} pagination={{ pageSize: 10, showTotal: (total) => `${total} câu hỏi` }} locale={{ emptyText: 'Bài học này chưa có câu hỏi.' }} />
      </div>
      <Modal title={editing ? 'Sửa câu hỏi' : 'Thêm câu hỏi'} open={modalOpen} onCancel={() => setModalOpen(false)} onOk={saveQuestion} confirmLoading={saving} okText="Lưu câu hỏi" cancelText="Hủy" width={760} destroyOnClose>
        <QuestionForm form={form} type={editing?.type || 'multiple_choice'} editing={editing} />
      </Modal>
    </>
  );
}
