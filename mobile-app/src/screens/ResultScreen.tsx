import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/AppText';
import { Feather } from '@expo/vector-icons';
import { AppButton } from '../components/AppButton';
import { Panel } from '../components/Panel';
import { Screen } from '../components/Screen';
import { api, getErrorMessage } from '../services/api';
import { useTheme, useThemedStyles } from '../theme';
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
  const { result, lessonTitle, previousXp, previousAchievementIds, questionLabels } = route.params;
  const [stats, setStats] = useState<ProgressStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);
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

  return (
    <Screen>
      {result.score >= 60 && <ConfettiBurst />}
      <ScrollView contentContainerStyle={styles.content}>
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

        <Text style={styles.sectionTitle}>Xem lại câu trả lời</Text>
        {result.results.map((item, index) => (
          <Animated.View key={String(item.question_id)} entering={FadeInUp.delay(index * 45).duration(260)}>
          <Panel style={[styles.questionResult, item.correct ? styles.correctPanel : styles.incorrectPanel]}>
            <View style={styles.resultHeading}>
              <View style={[styles.resultIcon, { backgroundColor: item.correct ? colors.greenPale : colors.redPale }]}>
                <Feather name={item.correct ? 'check' : 'x'} size={17} color={item.correct ? colors.greenDark : colors.red} />
              </View>
              <Text style={styles.resultQuestion} numberOfLines={3}>{index + 1}. {labelById.get(String(item.question_id)) || `Câu hỏi ${index + 1}`}</Text>
              <Text style={[styles.resultLabel, { color: item.correct ? colors.greenDark : colors.red }]}>{item.correct ? 'Đúng' : 'Sai'}</Text>
            </View>
            {!item.correct && (
              <Text style={styles.correctAnswer}>Đáp án: {answerText(item.correct_answer)}</Text>
            )}
            {!!item.explanation && <Text style={styles.explanation}>{item.explanation}</Text>}
          </Panel>
          </Animated.View>
        ))}

        {stats && stats.hearts <= 0 && (
          <Panel style={styles.heartsNotice}>
            <Feather name="heart" size={21} color={colors.red} />
            <Text style={styles.heartsText}>Bạn đã hết tim. Hồi tim để tiếp tục học nhé.</Text>
            <Text onPress={() => navigation.navigate('Hearts')} style={styles.heartsLink}>Hồi tim</Text>
          </Panel>
        )}

        <AppButton onPress={() => navigation.navigate('MainTabs')}>Tiếp tục học</AppButton>
      </ScrollView>
    </Screen>
  );
}

const useStyles = useThemedStyles((colors) => StyleSheet.create({
  content: { paddingHorizontal: 19, paddingTop: 18, paddingBottom: 25 },
  hero: { alignItems: 'center', paddingBottom: 18 },
  achievementTitle: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  title: { marginTop: 5, color: colors.ink, fontSize: 23, fontWeight: '900' },
  lessonTitle: { marginTop: 5, color: colors.muted, fontSize: 12 },
  scoreCircle: { width: 116, height: 116, marginTop: 17, alignItems: 'center', justifyContent: 'center', borderRadius: 60, borderWidth: 9, borderColor: colors.green, backgroundColor: colors.white },
  score: { color: colors.ink, fontSize: 28, fontWeight: '900' },
  scoreLabel: { marginTop: 2, color: colors.muted, fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  summary: { paddingHorizontal: 10, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', marginBottom: 19 },
  successBanner: { minHeight: 50, marginBottom: 16, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 9, borderRadius: 15, backgroundColor: colors.greenPale },
  successText: { color: colors.greenDark, fontSize: 13, fontWeight: '800' },
  summaryItem: { flex: 1, alignItems: 'center', gap: 5 },
  summaryIcon: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 11 },
  summaryValue: { color: colors.ink, fontSize: 15, fontWeight: '900' },
  summaryLabel: { color: colors.muted, fontSize: 9, textAlign: 'center' },
  summaryDivider: { width: 1, height: 55, backgroundColor: colors.line },
  statsError: { marginTop: -10, marginBottom: 16, color: colors.red, fontSize: 10, textAlign: 'center' },
  achievementBox: { marginBottom: 18, padding: 14, borderRadius: 17, borderWidth: 1.5, borderColor: colors.yellow, backgroundColor: colors.panel },
  sectionTitle: { marginTop: 2, marginBottom: 9, color: colors.ink, fontSize: 14, fontWeight: '900' },
  achievementRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 7 },
  achievementName: { color: colors.ink, fontSize: 12, fontWeight: '900' },
  achievementDesc: { marginTop: 2, color: colors.muted, fontSize: 10 },
  questionResult: { marginBottom: 9, padding: 13 },
  correctPanel: { borderColor: colors.greenPale, backgroundColor: colors.panel },
  incorrectPanel: { borderColor: colors.redPale, backgroundColor: colors.panel },
  resultHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  resultIcon: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  resultQuestion: { flex: 1, color: colors.ink, fontSize: 11, fontWeight: '800', lineHeight: 16 },
  resultLabel: { fontSize: 10, fontWeight: '900' },
  correctAnswer: { marginTop: 8, marginLeft: 36, color: colors.greenDark, fontSize: 10, fontWeight: '800' },
  explanation: { marginTop: 7, marginLeft: 36, color: colors.muted, fontSize: 10, lineHeight: 15 },
  heartsNotice: { marginVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.redPale },
  heartsText: { flex: 1, color: colors.ink, fontSize: 11, fontWeight: '700' },
  heartsLink: { color: colors.red, fontSize: 11, fontWeight: '900' },
}));
