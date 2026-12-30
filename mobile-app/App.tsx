import { DefaultTheme, DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import {
  Nunito_400Regular,
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
} from '@expo-google-fonts/nunito';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from './src/store/AuthContext';
import { configureAudioModeOnce } from './src/services/audio';
import { initializeApiUrl } from './src/services/api';
import { MainTabs } from './src/navigation/MainTabs';
import { RootStackParamList } from './src/navigation/types';
import { SignInScreen, SignUpScreen } from './src/screens/AuthScreen';
import HeartsScreen from './src/screens/HeartsScreen';
import LessonScreen from './src/screens/LessonScreen';
import ResultScreen from './src/screens/ResultScreen';
import ShopScreen from './src/screens/ShopScreen';
import { ThemeProvider, useTheme } from './src/theme';

const Stack = createNativeStackNavigator<RootStackParamList>();

function NavigationRoot() {
  const { accessToken, loading } = useAuth();
  const { colors, mode } = useTheme();
  const navigationTheme = {
    ...(mode === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(mode === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.background,
      card: colors.white,
      border: colors.line,
      text: colors.ink,
      primary: colors.green,
      notification: colors.red,
    },
  };

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.green} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={navigationTheme}>
      <StatusBar style={colors.background === '#10191E' ? 'light' : 'dark'} />
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        {accessToken ? (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="Lesson" component={LessonScreen} />
            <Stack.Screen name="Result" component={ResultScreen} />
            <Stack.Screen name="Hearts" component={HeartsScreen} />
            <Stack.Screen name="Shop" component={ShopScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="SignIn" component={SignInScreen} />
            <Stack.Screen name="SignUp" component={SignUpScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Nunito_400Regular,
    Nunito_500Medium,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  });

  useEffect(() => {
    void initializeApiUrl();
    void configureAudioModeOnce().catch((error: unknown) => {
      console.warn('Unable to configure audio mode:', error);
    });
  }, []);

  if (!fontsLoaded && !fontError) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F6FAFB' }}><ActivityIndicator size="large" color="#58CC02" /></View>;
  }

  return (
    <ThemeProvider>
      <AuthProvider>
        <NavigationRoot />
      </AuthProvider>
    </ThemeProvider>
  );
}
