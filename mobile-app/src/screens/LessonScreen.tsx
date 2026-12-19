import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as Speech from 'expo-speech';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppButton } from '../components/AppButton';
import { Panel } from '../components/Panel';
import { Screen } from '../components/Screen';
import { api, getErrorMessage } from '../services/api';
import { configureAudioModeOnce } from '../services/audio';
import { colors } from '../theme';
import { LearningQuestion, ProgressStats } from '../types/api';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Lesson'>;
type MatchingPair = { left: string; right: string };
type Answer = string | MatchingPair[];

export default function LessonScreen({ navigation, route }: Props) {
  const { lessonId, lessonTitle } = route.params;
  const [questions, setQuestions] = useState<LearningQuestion[]>([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [currentAnswer, setCurrentAnswer] = useState<Answer>('');
  const [matchingLeft, setMatchingLeft] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [baseline, setBaseline] = useState<ProgressStats | null>(null);
  const [checked, setChecked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    async function loadLesson() {
      setLoading(true);
      setError(null);
      try {
        const statsResponse = await api.get('/api/progress/me');
        const stats = statsResponse.data.data as ProgressStats;
        if (stats.hearts <= 0) {
          navigation.replace('Hearts');
          return;
        }
        const response = await api.get(`/api/learning/lessons/${lessonId}/questions`);
        const lessonQuestions = response.data.data.questions as LearningQuestion[];
        if (!lessonQuestions.length) throw new Error('Bài học chưa có câu hỏi.');
        if (active) {
          setBaseline(stats);
          setQuestions(lessonQuestions);
        }
      } catch (requestError) {
        if (active) setError(getErrorMessage(requestError));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadLesson();
    return () => {
      active = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
      Speech.stop();
    };
  }, [lessonId, navigation]);

  const question = questions[questionIndex];
  const isLast = questionIndex === questions.length - 1;
  const completionPercent = questions.length ? ((questionIndex + (checked ? 1 : 0)) / questions.length) * 100 : 0;
  const rightItems = useMemo(() => question?.matching?.right_items || [], [question]);

  function isAnswerComplete(value: Answer): boolean {
    if (!question) return false;
    if (question.type === 'matching') {
      const pairs = value as MatchingPair[];
      const leftItems = question.matching?.left_items || [];
      return pairs.length === leftItems.length && new Set(pairs.map((pair) => pair.right)).size === pairs.length;
    }
    return typeof value === 'string' && value.trim().length > 0;
  }

  function checkAnswer() {
    if (!isAnswerComplete(currentAnswer)) return;
    setAnswers((current) => ({ ...current, [String(question.question_id)]: currentAnswer }));
    setChecked(true);
  }

  function chooseMatchingRight(right: string) {
    if (!matchingLeft) return;
    const pairs = Array.isArray(currentAnswer) ? currentAnswer : [];
    const nextPairs = pairs.filter((pair) => pair.left !== matchingLeft && pair.right !== right);
    nextPairs.push({ left: matchingLeft, right });
    setCurrentAnswer(nextPairs);
    setMatchingLeft(null);
  }

  function showSpeechError() {
    setSpeechError('Không thể phát âm thanh. Vui lòng thử lại.');
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setSpeechError(null), 3000);
  }

  async function playAudio() {
    const audioText = question?.audio_text;
    if (!audioText) return;
    setSpeechError(null);
    try {
      await configureAudioModeOnce();
      await Speech.stop();
      await new Promise<void>((resolve, reject) => {
        Speech.speak(audioText, {
          language: 'en-US',
          rate: 0.85,
          onDone: resolve,
          onStopped: resolve,
          onError: reject,
        });
      });
    } catch {
      showSpeechError();
    }
  }

  async function submitLesson(nextAnswers: Record<string, Answer>) {
    if (!baseline) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        answers: questions.map((item) => ({
          question_id: item.question_id,
          answer: nextAnswers[String(item.question_id)],
        })),
      };
      const { data } = await api.post(`/api/learning/lessons/${lessonId}/submit`, payload);
      const questionLabels = questions.map((item) => ({
        id: String(item.question_id),
        text: item.question_text,
      }));
      navigation.replace('Result', {
        result: data.data,
        lessonTitle,
        previousXp: baseline.xp,
        previousAchievementIds: baseline.achievements.map((item) => String(item.id)),
        questionLabels,
      });
    } catch (requestError) {
      if ((requestError as { response?: { status?: number } }).response?.status === 403) {
        Alert.alert('Hết tim mất rồi!', 'Hãy chờ hồi tim hoặc đổi XP để tiếp tục.', [
          { text: 'Đến hồi tim', onPress: () => navigation.replace('Hearts') },
        ]);
      } else {
        setError(getErrorMessage(requestError));
      }
    } finally {
      setSubmitting(false);
    }
  }

  function continueLesson() {
    if (!question) return;
    const nextAnswers = { ...answers, [String(question.question_id)]: currentAnswer };
    setAnswers(nextAnswers);
    if (isLast) {
      void submitLesson(nextAnswers);
      return;
    }
    setQuestionIndex((index) => index + 1);
    setCurrentAnswer('');
    setMatchingLeft(null);
    setChecked(false);
  }

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}><ActivityIndicator size="large" color={colors.green} /><Text style={styles.muted}>Đang tải bài học…</Text></View>
      </Screen>
    );
  }

  if (error && !questions.length) {
    return (
      <Screen>
        <View style={styles.errorScreen}>
          <Text style={styles.errorEmoji}>🧩</Text>
          <Text style={styles.errorTitle}>Chưa mở được bài học</Text>
          <Text style={styles.errorText}>{error}</Text>
          <AppButton onPress={() => navigation.goBack()}>Quay lại lộ trình</AppButton>
        </View>
      </Screen>
    );
  }

  if (!question) return null;

  return (
    <Screen>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.closeButton}>
            <Ionicons name="close" size={23} color={colors.muted} />
          </Pressable>
          <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${completionPercent}%` }]} /></View>
          <View style={styles.heartTag}><Ionicons name="heart" size={16} color={colors.red} /><Text style={styles.heartCount}>{baseline?.hearts ?? 0}</Text></View>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Text style={styles.lessonLabel}>{lessonTitle}</Text>
          <Text style={styles.questionCount}>CÂU {questionIndex + 1} / {questions.length}</Text>
          <Text style={styles.questionText}>{question.question_text}</Text>

          {question.type === 'listening' && (
            <Pressable
              onPress={() => { void playAudio(); }}
              style={styles.audioButton}
            >
              <View style={styles.audioIcon}><Ionicons name="volume-high" size={25} color={colors.white} /></View>
              <View style={styles.audioCopy}><Text style={styles.audioTitle}>Nghe câu nói</Text><Text style={styles.audioSubtitle}>Chạm để nghe lại</Text></View>
              <Ionicons name="play-circle" size={28} color={colors.blue} />
            </Pressable>
          )}

          {(question.type === 'multiple_choice' || question.type === 'listening') && (
            <View style={styles.answerList}>
              {(question.options || []).map((option, index) => {
                const optionAnswer = question.type === 'multiple_choice' ? String(option.id) : option.text;
                const selected = String(currentAnswer) === optionAnswer;
                return (
                  <Pressable
                    key={String(option.id)}
                    disabled={checked}
                    onPress={() => setCurrentAnswer(optionAnswer)}
                    style={[styles.answerOption, selected && styles.answerSelected]}
                  >
                    <View style={[styles.choiceLetter, selected && styles.choiceLetterSelected]}><Text style={[styles.choiceLetterText, selected && styles.choiceLetterTextSelected]}>{String.fromCharCode(65 + index)}</Text></View>
                    <Text style={[styles.answerText, selected && styles.answerTextSelected]}>{option.text}</Text>
                    {selected && <Ionicons name="checkmark-circle" size={21} color={colors.greenDark} />}
                  </Pressable>
                );
              })}
            </View>
          )}

          {question.type === 'fill_blank' && (
            <>
              <Text style={styles.answerPrompt}>Điền câu trả lời của bạn</Text>
              <TextInput
                editable={!checked}
                value={typeof currentAnswer === 'string' ? currentAnswer : ''}
                onChangeText={setCurrentAnswer}
                placeholder="Nhập câu trả lời…"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                style={styles.textAnswer}
                returnKeyType="done"
              />
            </>
          )}

          {question.type === 'matching' && (
            <View style={styles.matchingContainer}>
              <Text style={styles.answerPrompt}>Chọn vế trái, sau đó chọn cặp tương ứng</Text>
              {(question.matching?.left_items || []).map((left) => {
                const pairs = Array.isArray(currentAnswer) ? currentAnswer : [];
                const pair = pairs.find((item) => item.left === left);
                const active = matchingLeft === left;
                return (
                  <Pressable
                    key={left}
                    disabled={checked}
                    onPress={() => setMatchingLeft(active ? null : left)}
                    style={[styles.matchRow, active && styles.matchRowActive]}
                  >
                    <Text style={styles.matchLeft}>{left}</Text>
                    <View style={styles.matchRightSlot}>
                      {pair
                        ? <Text style={styles.matchRightText}>{pair.right}</Text>
                        : <Text style={styles.matchPlaceholder}>{active ? 'Chọn bên phải bên dưới' : 'Chạm để ghép'} </Text>}
                    </View>
                    <Ionicons name={pair ? 'checkmark-circle' : 'chevron-forward'} size={18} color={pair ? colors.green : colors.locked} />
                  </Pressable>
                );
              })}
              {!!matchingLeft && (
                <View style={styles.rightChoices}>
                  {rightItems.map((right) => {
                    const used = Array.isArray(currentAnswer) && currentAnswer.some((pair) => pair.right === right);
                    return (
                      <Pressable key={right} onPress={() => chooseMatchingRight(right)} style={[styles.rightChip, used && styles.usedRightChip]}>
                        <Text style={[styles.rightChipText, used && styles.usedRightText]}>{right}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          )}

          {checked && (
            <View style={styles.recordedPanel}>
              <Ionicons name="checkmark-circle" size={21} color={colors.blue} />
              <View style={styles.recordedCopy}>
                <Text style={styles.recordedTitle}>Đã ghi nhận câu trả lời</Text>
                <Text style={styles.recordedText}>Bài học sẽ được chấm và giải thích sau khi bạn gửi bài.</Text>
              </View>
            </View>
          )}
          {!!error && <Text style={styles.submitError}>{error}</Text>}
        </ScrollView>

        {speechError && (
          <View pointerEvents="none" style={styles.toast}>
            <Ionicons name="alert-circle" size={18} color={colors.white} />
            <Text style={styles.toastText}>{speechError}</Text>
          </View>
        )}

        <View style={styles.footer}>
          {!checked
            ? <AppButton onPress={checkAnswer} disabled={!isAnswerComplete(currentAnswer)}>Kiểm tra</AppButton>
            : <AppButton onPress={continueLesson} loading={submitting}>{isLast ? 'Gửi bài' : 'Tiếp tục'}</AppButton>}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 11 },
  closeButton: { width: 28, height: 32, alignItems: 'center', justifyContent: 'center' },
  progressTrack: { flex: 1, height: 12, borderRadius: 8, overflow: 'hidden', backgroundColor: '#E8EFF1' },
  progressFill: { height: '100%', borderRadius: 8, backgroundColor: colors.green },
  heartTag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 13, backgroundColor: colors.redPale },
  heartCount: { color: colors.red, fontSize: 12, fontWeight: '900' },
  body: { flexGrow: 1, paddingHorizontal: 21, paddingTop: 16, paddingBottom: 18 },
  lessonLabel: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  questionCount: { marginTop: 20, color: colors.blue, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  questionText: { marginTop: 8, marginBottom: 20, color: colors.ink, fontSize: 22, lineHeight: 30, fontWeight: '900' },
  answerList: { gap: 10 },
  answerOption: { minHeight: 59, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1.5, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.white },
  answerSelected: { borderColor: colors.blue, backgroundColor: '#F1FAFF' },
  choiceLetter: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: '#F0F4F5' },
  choiceLetterSelected: { backgroundColor: colors.blue },
  choiceLetterText: { color: colors.muted, fontSize: 12, fontWeight: '900' },
  choiceLetterTextSelected: { color: colors.white },
  answerText: { flex: 1, color: colors.ink, fontSize: 14, fontWeight: '700' },
  answerTextSelected: { color: '#1177A8' },
  answerPrompt: { marginBottom: 10, color: colors.muted, fontSize: 12, fontWeight: '700' },
  textAnswer: { minHeight: 58, paddingHorizontal: 15, borderRadius: 16, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.white, color: colors.ink, fontSize: 16 },
  audioButton: { minHeight: 80, marginBottom: 15, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, backgroundColor: colors.bluePale },
  audioIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: colors.blue },
  audioCopy: { flex: 1 },
  audioTitle: { color: colors.ink, fontSize: 14, fontWeight: '900' },
  audioSubtitle: { marginTop: 4, color: colors.muted, fontSize: 11 },
  matchingContainer: { gap: 9 },
  matchRow: { minHeight: 52, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.white },
  matchRowActive: { borderColor: colors.blue, backgroundColor: '#F1FAFF' },
  matchLeft: { flex: 1, color: colors.ink, fontSize: 12, fontWeight: '900' },
  matchRightSlot: { flex: 1, alignItems: 'flex-end' },
  matchRightText: { color: colors.greenDark, fontSize: 12, fontWeight: '900' },
  matchPlaceholder: { color: colors.muted, fontSize: 9, textAlign: 'right' },
  rightChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 5 },
  rightChip: { paddingHorizontal: 11, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5, borderColor: colors.blue, backgroundColor: colors.white },
  usedRightChip: { borderColor: colors.green, backgroundColor: colors.greenPale },
  rightChipText: { color: colors.ink, fontSize: 11, fontWeight: '800' },
  usedRightText: { color: colors.greenDark },
  recordedPanel: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, marginTop: 19, padding: 13, borderRadius: 15, backgroundColor: colors.bluePale },
  recordedCopy: { flex: 1 },
  recordedTitle: { color: '#087BAF', fontSize: 12, fontWeight: '900' },
  recordedText: { marginTop: 4, color: '#4088A5', fontSize: 10, lineHeight: 15 },
  submitError: { marginTop: 13, color: colors.red, fontSize: 12, fontWeight: '700' },
  footer: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 17, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white },
  toast: { position: 'absolute', right: 20, bottom: 84, left: 20, zIndex: 2, minHeight: 44, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, backgroundColor: '#343A40', elevation: 5 },
  toastText: { color: colors.white, fontSize: 12, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  muted: { color: colors.muted, fontSize: 12 },
  errorScreen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 27 },
  errorEmoji: { fontSize: 43, marginBottom: 12 },
  errorTitle: { color: colors.ink, fontSize: 18, fontWeight: '900' },
  errorText: { marginTop: 8, marginBottom: 17, color: colors.muted, textAlign: 'center', fontSize: 12, lineHeight: 18 },
});
