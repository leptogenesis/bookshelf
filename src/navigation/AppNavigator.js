// src/navigation/AppNavigator.js
import React from 'react';
import { Text } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useColorScheme } from 'react-native';
import { COLORS_LIGHT, COLORS_DARK } from '../components/theme';

import LibraryScreen  from '../screens/LibraryScreen';
import ScanScreen     from '../screens/ScanScreen';
import SettingsScreen from '../screens/SettingsScreen';
import DetailScreen   from '../screens/DetailScreen';
import EditScreen     from '../screens/EditScreen';

const Tab   = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const LibraryStack = () => {
  const scheme = useColorScheme();
  const C = scheme === 'dark' ? COLORS_DARK : COLORS_LIGHT;
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle:      { backgroundColor: C.bg },
        headerTintColor:  C.text,
        headerShadowVisible: false,
        headerBackTitle:  'Back',
      }}
    >
      <Stack.Screen name="LibraryList" component={LibraryScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Detail"  component={DetailScreen}  options={{ title: 'Book details' }} />
      <Stack.Screen name="Edit"    component={EditScreen}    options={{ title: 'Edit book' }} />
    </Stack.Navigator>
  );
};

const ICONS = {
  Library:  { active: '📚', inactive: '📚' },
  Scan:     { active: '📷', inactive: '📷' },
  Settings: { active: '⚙️', inactive: '⚙️' },
};

export default function AppNavigator() {
  const scheme = useColorScheme();
  const C = scheme === 'dark' ? COLORS_DARK : COLORS_LIGHT;

  const navTheme = {
    ...(scheme === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(scheme === 'dark' ? DarkTheme : DefaultTheme).colors,
      background: C.bg,
      card:       C.bg,
      text:       C.text,
      border:     C.border,
      primary:    C.accent,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarIcon: ({ focused, size }) => (
            <Text style={{ fontSize: size - 4 }}>
              {focused ? ICONS[route.name]?.active : ICONS[route.name]?.inactive}
            </Text>
          ),
          tabBarActiveTintColor:   C.accent,
          tabBarInactiveTintColor: C.textSecondary,
          tabBarStyle: {
            backgroundColor:  C.bg,
            borderTopColor:   C.border,
            borderTopWidth:   0.5,
          },
          tabBarLabelStyle: { fontSize: 11 },
        })}
      >
        <Tab.Screen name="Library"  component={LibraryStack} />
        <Tab.Screen name="Scan"     component={ScanScreen}   />
        <Tab.Screen name="Settings" component={SettingsScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
