import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import {
  Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '../components/AppText';
import { AppButton } from '../components/AppButton';
import { Screen } from '../components/Screen';
import { useAuth } from '../store/AuthContext';
import { typography, useTheme, useThemedStyles } from '../theme';
import { RootStackParamList } from '../navigation/types';
import { getErrorMessage } from '../services/api';
import { Mascot } from '../components/Mascot';

type Props = { mode: 'signin' | 'signup' };

function AuthScreen({ mode }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { signIn, register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const isSignup = mode === 'signup';

  async function submit() {
    setError('');
    if (isSignup && !name.trim()) {
      setError('Vui lòng nhập tên của bạn.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Email chưa đúng định dạng.');
      return;
    }
    if (password.length < 8) {
      setError('Mật khẩu cần có ít nhất 8 ký tự.');
      return;
    }

    setLoading(true);
    try {
      if (isSignup) await register(name, email, password);
      else await signIn(email, password);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>
            <View style={styles.brandRow}>
              <Image source={require('../../assets/icon.png')} style={styles.brandIcon} />
              <Text style={styles.brandName}>English Learning</Text>
            </View>
            <View style={styles.hero}>
              <View style={styles.heroIllustration}>
                <Mascot mood="default" size={122} />
                <View style={styles.sparkleOne}><Feather name="star" size={20} color={colors.yellow} /></View>
                <View style={styles.sparkleTwo}><Feather name="star" size={17} color={colors.blue} /></View>
              </View>
              <Text style={styles.title}>{isSignup ? 'Bắt đầu hành trình!' : 'Học một chút mỗi ngày'}</Text>
              <Text style={styles.subtitle}>{isSignup ? 'Tạo tài khoản để lưu tiến độ học tập.' : 'Đăng nhập để tiếp tục chuỗi ngày học của bạn.'}</Text>
            </View>

            {isSignup && (
              <View style={styles.inputWrap}>
                <Feather name="user" size={19} color={colors.muted} />
                <TextInput value={name} onChangeText={setName} placeholder="Tên của bạn" placeholderTextColor={colors.muted} style={styles.input} autoCapitalize="words" maxLength={100} />
              </View>
            )}
            <View style={styles.inputWrap}>
              <Feather name="mail" size={19} color={colors.muted} />
              <TextInput value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor={colors.muted} style={styles.input} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            </View>
            <View style={styles.inputWrap}>
              <Feather name="lock" size={19} color={colors.muted} />
              <TextInput value={password} onChangeText={setPassword} placeholder="Mật khẩu (ít nhất 8 ký tự)" placeholderTextColor={colors.muted} style={styles.input} secureTextEntry autoComplete={isSignup ? 'new-password' : 'current-password'} />
            </View>
            {!!error && <View style={styles.errorBox}><Feather name="alert-circle" size={18} color={colors.red} /><Text style={styles.errorText}>{error}</Text></View>}
            <AppButton onPress={submit} loading={loading} style={styles.submitButton}>{isSignup ? 'Tạo tài khoản' : 'Đăng nhập'}</AppButton>
            <Pressable
              onPress={() => navigation.navigate(isSignup ? 'SignIn' : 'SignUp')}
              style={styles.switchMode}
            >
              <Text style={styles.switchText}>{isSignup ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'} </Text>
              <Text style={styles.switchLink}>{isSignup ? 'Đăng nhập' : 'Đăng ký'}</Text>
            </Pressable>
            <Text style={styles.terms}>Mỗi bài học nhỏ đưa bạn đến gần hơn với mục tiêu.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

export function SignInScreen() {
  return <AuthScreen mode="signin" />;
}

export function SignUpScreen() {
  return <AuthScreen mode="signup" />;
}

const useStyles = useThemedStyles((colors) => StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 25, paddingTop: 18, paddingBottom: 24 },
  content: { width: '100%', maxWidth: 420, flexGrow: 1 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandIcon: { width: 40, height: 40, borderRadius: 14 },
  brandName: { color: colors.ink, fontSize: 20, lineHeight: 24, fontWeight: '900' },
  hero: { alignItems: 'center', marginTop: 34, marginBottom: 25 },
  heroIllustration: { position: 'relative', width: 140, height: 130, borderRadius: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.greenPale },
  sparkleOne: { position: 'absolute', top: 15, right: 12 },
  sparkleTwo: { position: 'absolute', bottom: 17, left: 10 },
  title: { marginTop: 21, color: colors.ink, fontSize: typography.pageTitle, fontWeight: '900', textAlign: 'center' },
  subtitle: { marginTop: 8, maxWidth: 300, color: colors.muted, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  inputWrap: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 12, paddingHorizontal: 15, borderRadius: 16, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.white },
  input: { flex: 1, color: colors.ink, paddingVertical: 13, fontSize: 16, fontFamily: 'Nunito_400Regular' },
  errorBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 12, padding: 12, borderRadius: 12, backgroundColor: colors.redPale },
  errorText: { flex: 1, color: colors.red, fontSize: 14, lineHeight: 20 },
  submitButton: { width: '100%', marginTop: 5 },
  switchMode: { flexDirection: 'row', justifyContent: 'center', marginTop: 20, padding: 8 },
  switchText: { color: colors.muted, fontSize: 14 },
  switchLink: { color: colors.greenDark, fontSize: 14, fontWeight: '900' },
  terms: { marginTop: 'auto', paddingTop: 22, color: colors.muted, textAlign: 'center', fontSize: 14 },
}));
