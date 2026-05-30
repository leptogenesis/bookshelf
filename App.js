// App.js
import React, { useEffect, useState, Component } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, useColorScheme, ScrollView } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getDB } from './src/db/database';
import AppNavigator from './src/navigation/AppNavigator';
import { COLORS_LIGHT, COLORS_DARK } from './src/components/theme';

class ErrorBoundary extends Component {
  state = { error: null };
  componentDidCatch(error, info) {
    this.setState({ error: error.message + '\n\n' + error.stack + '\n\nComponent: ' + info.componentStack });
  }
  render() {
    if (this.state.error) {
      return (
        <ScrollView style={{ flex: 1, backgroundColor: '#fff', padding: 20 }}>
          <Text style={{ color: 'red', fontSize: 14, fontFamily: 'monospace' }}>
            {this.state.error}
          </Text>
        </ScrollView>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState(null);
  const scheme = useColorScheme();
  const C = scheme === 'dark' ? COLORS_DARK : COLORS_LIGHT;

  useEffect(() => {
    const init = async () => {
      try {
        await getDB();
      } catch (e) {
        setInitError('DB Error: ' + e.message + '\n' + e.stack);
      } finally {
        setReady(true);
      }
    };
    init();
  }, []);

  if (initError) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: '#fff', padding: 20 }}>
        <Text style={{ color: 'red', fontSize: 14, fontFamily: 'monospace' }}>{initError}</Text>
      </ScrollView>
    );
  }

  if (!ready) {
    return (
      <View style={[styles.splash, { backgroundColor: C.bg }]}>
        <Text style={{ fontSize: 56 }}>📚</Text>
        <Text style={[styles.appName, { color: C.text }]}>BookShelf</Text>
        <ActivityIndicator color={C.accent} style={{ marginTop: 24 }} />
      </View>
    );
  }

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <AppNavigator />
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  appName: {
    fontSize: 28,
    fontWeight: '600',
    letterSpacing: -0.5,
    marginTop: 8,
  },
});
