import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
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
import { colors } from './src/theme';

const Stack = createNativeStackNavigator<RootStackParamList>();

function NavigationRoot() {
  const { accessToken, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.green} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar style="dark" />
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
  useEffect(() => {
    void initializeApiUrl();
    void configureAudioModeOnce().catch((error: unknown) => {
      console.warn('Unable to configure audio mode:', error);
    });
  }, []);

  return (
    <AuthProvider>
      <NavigationRoot />
    </AuthProvider>
  );
}
