import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { AppTabParamList } from './types';
import LearnScreen from '../screens/LearnScreen';
import QuestsScreen from '../screens/QuestsScreen';
import LeaderboardScreen from '../screens/LeaderboardScreen';
import ProfileScreen from '../screens/ProfileScreen';
import { useTheme } from '../theme';

const Tab = createBottomTabNavigator<AppTabParamList>();

const tabIcons: Record<keyof AppTabParamList, keyof typeof Feather.glyphMap> = {
  Learn: 'map',
  Quests: 'gift',
  Leaderboard: 'award',
  Profile: 'user',
};

const tabLabels: Record<keyof AppTabParamList, string> = {
  Learn: 'Học',
  Quests: 'Nhiệm vụ',
  Leaderboard: 'Xếp hạng',
  Profile: 'Hồ sơ',
};

function TabIcon({ name, color, size, focused }: {
  name: keyof typeof Feather.glyphMap;
  color: string;
  size: number;
  focused: boolean;
}) {
  const scale = useSharedValue(focused ? 1.08 : 1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  useEffect(() => {
    scale.value = withSpring(focused ? 1.12 : 1, { damping: 13, stiffness: 220 });
  }, [focused, scale]);

  return <Animated.View style={style}><Feather name={name} size={size + 1} color={color} /></Animated.View>;
}

export function MainTabs() {
  const { colors } = useTheme();
  return (
    <Tab.Navigator
      screenListeners={{
        tabPress: () => {
          void Haptics.selectionAsync().catch((error: unknown) => console.warn('Unable to trigger tab haptic feedback:', error));
        },
      }}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.greenDark,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: 'Nunito_700Bold', fontWeight: '700', fontSize: 12, marginBottom: 4 },
        tabBarStyle: {
          height: 66,
          paddingTop: 7,
          paddingBottom: 7,
          borderTopColor: colors.line,
          backgroundColor: colors.white,
          elevation: 8,
          shadowColor: '#1C2A31',
          shadowOpacity: 0.06,
          shadowRadius: 12,
        },
        tabBarIcon: ({ color, size, focused }) => (
          <TabIcon name={tabIcons[route.name]} size={size} color={color} focused={focused} />
        ),
        tabBarLabel: tabLabels[route.name],
      })}
    >
      <Tab.Screen name="Learn" component={LearnScreen} />
      <Tab.Screen name="Quests" component={QuestsScreen} />
      <Tab.Screen name="Leaderboard" component={LeaderboardScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
