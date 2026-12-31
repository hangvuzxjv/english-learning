import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/AppText';
import { Feather } from '@expo/vector-icons';
import { AppButton } from '../components/AppButton';
import { Panel } from '../components/Panel';
import { Screen } from '../components/Screen';
import { api, getErrorMessage } from '../services/api';
import { typography, useTheme, useThemedStyles } from '../theme';
import { ProgressStats } from '../types/api';
import { RootStackParamList } from '../navigation/types';
import { Mascot } from '../components/Mascot';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { AnimatedNumber } from '../components/AnimatedNumber';
import Animated, { FadeInUp, SlideInUp } from 'react-native-reanimated';

type Props = NativeStackScreenProps<RootStackParamList, 'Result'>;

function answerText(answer: unknown): string {
  if (Array.isArray(answer)) {
    if (answer.length && typeof answer[0] === 'object' && answer[0] !== null && 'left' in answer[0]) {
      return answer.map((pair) => `${pair.left} → ${pair.right}`).join(' · ');
    }
    return answer.join(', ');
  }
  if (answer && typeof answer === 'object' && 'text' in answer) {
    return String(answer.text);
  }
  return String(answer ?? '—');
}

export default function ResultScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { result, lessonTitle, previousXp, previousAchievementIds, questionLabels } = route.params;
  const [stats, setStats] = useState<ProgressStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [expandedQuestions, setExpandedQuestions] = useState<Set<string>>(() => new Set());
  const labelById = useMemo(() => new Map(questionLabels.map((item) => [item.id, item.text])), [questionLabels]);

  useEffect(() => {
    let active = true;
    api.get('/api/progress/me')
      .then(({ data }) => { if (active) setStats(data.data as ProgressStats); })
      .catch((error: unknown) => { if (active) setStatsError(getErrorMessage(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const newAchievements = (stats?.achievements || []).filter((item) => !previousAchievementIds.includes(String(item.id)));
  const earnedXp = stats ? Math.max(0, stats.xp - previousXp) : null;
  const encouragingText = result.score >= 90 ? 'Xuất sắc lắm!' : result.score >= 60 ? 'Bài học hoàn thành!' : 'Cố lên, bạn đang tiến bộ!';
  const wrongResults = result.results.filter((item) => !item.correct);

  return (
    <Screen>
      {result.score >= 60 && <ConfettiBurst />}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Mascot mood={result.score >= 60 ? 'happy' : 'sad'} size={118} />
          <Text style={styles.title}>{encouragingText}</Text>
          <Text style={styles.lessonTitle}>{lessonTitle}</Text>
          <View style={styles.scoreCircle}>
            <Text style={styles.score}>{result.score}%</Text>
            <Text style={styles.scoreLabel}>ĐIỂM SỐ</Text>
          </View>
        </View>

        {result.score >= 60 && (
          <Animated.View entering={SlideInUp.duration(420)} style={styles.successBanner}>
            <Feather name="check-circle" size={20} color={colors.greenDark} />
            <Text style={styles.successText}>Tuyệt vời! Bài học đã hoàn thành.</Text>
          </Animated.View>
        )}

        <Panel style={styles.summary}>
          <View style={styles.summaryItem}>
            <View style={[styles.summaryIcon, { backgroundColor: '#FFF5D5' }]}><Feather name="star" size={18} color={colors.yellow} /></View>
            {loading ? <ActivityIndicator size="small" color={colors.green} /> : <AnimatedNumber initialValue={0} value={earnedXp ?? 0} style={styles.summaryValue} suffix=" XP" />}
            <Text style={styles.summaryLabel}>XP nhận được</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <View style={[styles.summaryIcon, { backgroundColor: '#FFF0E0' }]}><Feather name="zap" size={18} color={colors.orange} /></View>
            <AnimatedNumber value={stats?.streak ?? 0} style={styles.summaryValue} />
            <Text style={styles.summaryLabel}>Chuỗi ngày</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <View style={[styles.summaryIcon, { backgroundColor: '#E8F8D9' }]}><Feather name="check-circle" size={18} color={colors.green} /></View>
            <Text style={styles.summaryValue}>{result.correct_count}/{result.total_questions}</Text>
            <Text style={styles.summaryLabel}>Câu đúng</Text>
          </View>
        </Panel>
        {!!statsError && <Text style={styles.statsError}>{statsError} XP và chuỗi ngày chưa thể cập nhật.</Text>}

        {!!newAchievements.length && (
          <View style={styles.achievementBox}>
            <View style={styles.achievementTitle}><Feather name="award" color={colors.orange} size={19} /><Text style={styles.sectionTitle}>Thành tựu mới</Text></View>
            {newAchievements.map((item) => (
              <View key={String(item.id)} style={styles.achievementRow}>
                <Feather name="award" color={colors.orange} size={22} />
                <View style={{ flex: 1 }}><Text style={styles.achievementName}>{item.title || item.name}</Text><Text style={styles.achievementDesc}>{item.description}</Text></View>
                <Feather name="star" color={colors.yellow} size={18} />
              </View>
            ))}
          </View>
        )}

        {wrongResults.length === 0 ? (
          <Panel style={styles.allCorrectNotice}>
            <Feather name="check-circle" size={21} color={colors.green} />
            <Text style={styles.allCorrectText}>Bạn trả lời đúng tất cả!</Text>
          </Panel>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Câu làm sai</Text>
            {wrongResults.map((item, index) => (
              <Animated.View key={String(item.question_id)} entering={FadeInUp.delay(index * 45).duration(260)}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: expandedQuestions.has(String(item.question_id)) }}
                  onPress={() => setExpandedQuestions((current) => {
                    const next = new Set(current);
                    const id = String(item.question_id);
                    if (next.has(id)) next.delete(id);
                    else next.add(id);
                    return next;
                  })}
                >
                  <Panel style={[styles.questionResult, styles.incorrectPanel]}>
                    <View style={styles.resultQuestionRow}>
                      <Text style={styles.resultQuestion}>
                        {index + 1}. {item.question_text || labelById.get(String(item.question_id)) || `Câu hỏi ${index + 1}`}
                      </Text>
                      <Feather name={expandedQuestions.has(String(item.question_id)) ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />
                    </View>
                    <View style={styles.answerGroup}>
                      <Text style={[styles.answerLabel, { color: colors.green }]}>Đáp án đúng</Text>
                      <Text style={[styles.answerText, { color: colors.green }]}>{answerText(item.correct_answer)}</Text>
                    </View>
                    {expandedQuestions.has(String(item.question_id)) && (
                      <>
                        <View style={styles.answerGroup}>
                          <Text style={[styles.answerLabel, { color: colors.red }]}>Đáp án bạn chọn</Text>
                          <Text style={[styles.answerText, { color: colors.red }]}>{answerText(item.selected_answer)}</Text>
                        </View>
                        {!!item.explanation && <Text style={styles.explanation}>Giải thích: {item.explanation}</Text>}
                      </>
                    )}
                  </Panel>
                </Pressable>
              </Animated.View>
            ))}
          </>
        )}

        {stats && stats.hearts <= 0 && (
          <Panel style={styles.heartsNotice}>
            <Feather name="heart" size={21} color={colors.red} />
            <Text style={styles.heartsText}>Bạn đã hết tim. Hồi tim để tiếp tục học nhé.</Text>
            <Text onPress={() => navigation.navigate('Hearts')} style={styles.heartsLink}>Hồi tim</Text>
          </Panel>
        )}

      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {wrongResults.length > 0 && (
          <AppButton
            variant="outline"
            style={styles.footerButton}
            onPress={() => navigation.navigate('Lesson', {
              courseId: 'review',
              lessonId: 'review',
              lessonTitle: 'Ôn tập câu sai',
              isReview: true,
            })}
          >
            Ôn lại câu sai
          </AppButton>
        )}
        <AppButton style={styles.footerButton} onPress={() => navigation.navigate('MainTabs')}>Tiếp tục</AppButton>
      </View>
    </Screen>
  );
}

const useStyles = useThemedStyles((colors) => StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 24, gap: 16 },
  footer: { paddingHorizontal: 16, paddingTop: 10, gap: 10, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.background },
  footerButton: { width: '100%' },
  hero: { alignItems: 'center', paddingBottom: 18 },
  achievementTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { marginTop: 5, color: colors.ink, fontSize: typography.pageTitle, fontWeight: '900', textAlign: 'center' },
  lessonTitle: { marginTop: 5, color: colors.muted, fontSize: 16, textAlign: 'center' },
  scoreCircle: { width: 116, height: 116, marginTop: 17, alignItems: 'center', justifyContent: 'center', borderRadius: 60, borderWidth: 9, borderColor: colors.green, backgroundColor: colors.white },
  score: { color: colors.ink, fontSize: 28, fontWeight: '900' },
  scoreLabel: { marginTop: 2, color: colors.muted, fontSize: 15, fontWeight: '900', letterSpacing: 1 },
  summary: { paddingHorizontal: 10, paddingVertical: 15, flexDirection: 'row', alignItems: 'center' },
  successBanner: { minHeight: 50, marginBottom: 16, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 9, borderRadius: 15, backgroundColor: colors.greenPale },
  successText: { flex: 1, color: colors.greenDark, fontSize: 16, fontWeight: '800' },
  summaryItem: { flex: 1, alignItems: 'center', gap: 5 },
  summaryIcon: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 11 },
  summaryValue: { color: colors.ink, fontSize: 16, fontWeight: '900', textAlign: 'center' },
  summaryLabel: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  summaryDivider: { width: 1, height: 55, backgroundColor: colors.line },
  statsError: { color: colors.red, fontSize: 14, textAlign: 'center' },
  achievementBox: { padding: 16, borderRadius: 20, borderWidth: 1.5, borderColor: colors.yellow, backgroundColor: colors.panel, gap: 10 },
  sectionTitle: { marginTop: 2, marginBottom: 0, color: colors.ink, fontSize: typography.cardTitle, fontWeight: '900' },
  achievementRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  achievementName: { color: colors.ink, fontSize: 16, fontWeight: '900' },
  achievementDesc: { marginTop: 2, color: colors.muted, fontSize: 14 },
  questionResult: { marginBottom: 12, padding: 16, gap: 12 },
  incorrectPanel: { borderColor: colors.redPale, backgroundColor: colors.panel },
  resultQuestionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  resultQuestion: { flex: 1, color: colors.ink, fontSize: 16, fontWeight: '800', lineHeight: 23 },
  answerGroup: { gap: 3 },
  answerLabel: { fontSize: 14, fontWeight: '800' },
  answerText: { fontSize: 16, lineHeight: 23 },
  explanation: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  allCorrectNotice: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.greenPale },
  allCorrectText: { flex: 1, color: colors.greenDark, fontSize: 16, fontWeight: '800' },
  heartsNotice: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.redPale },
  heartsText: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '700' },
  heartsLink: { color: colors.red, fontSize: 15, fontWeight: '900' },
}));
