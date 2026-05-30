// src/screens/SettingsScreen.js
import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, Switch, Alert,
  TouchableOpacity,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  saveWebDAVConfig, loadWebDAVConfig, clearWebDAVConfig,
  testConnection, downloadLibrary, uploadLibrary,
} from '../services/webdavSync';
import { getLastSync } from '../db/database';
import { useTheme, typography, spacing, radius } from '../components/theme';
import { Button, Input, Card, SectionHeader, DetailRow, Divider, Badge } from '../components/ui';

export default function SettingsScreen() {
  const C = useTheme();

  const [storageMode, setStorageMode] = useState('local');
  const [webdavURL,   setWebdavURL]   = useState('');
  const [webdavUser,  setWebdavUser]  = useState('');
  const [webdavPass,  setWebdavPass]  = useState('');
  const [isbndbKey,   setIsbndbKey]   = useState('');
  const [googleKey,   setGoogleKey]   = useState('');
  const [testing,     setTesting]     = useState(false);
  const [syncing,     setSyncing]     = useState(false);
  const [lastSync,    setLastSync]    = useState(null);
  const [readOnly,    setReadOnly]    = useState(false);
  const [connStatus,  setConnStatus]  = useState(null); // null | 'ok' | 'error'

  useEffect(() => {
    const load = async () => {
      const mode = await AsyncStorage.getItem('storage_mode') || 'local';
      setStorageMode(mode);

      const ro = await AsyncStorage.getItem('webdav_readonly');
      setReadOnly(ro === 'true');

      const cfg = await loadWebDAVConfig();
      if (cfg) {
        setWebdavURL(cfg.url      || '');
        setWebdavUser(cfg.username || '');
        setWebdavPass(cfg.password || '');
      }

      const key = await AsyncStorage.getItem('isbndb_api_key');
      if (key) setIsbndbKey(key);
      const gkey = await AsyncStorage.getItem('google_books_api_key');
      if (gkey) setGoogleKey(gkey);

      const ls = await getLastSync();
      setLastSync(ls);
    };
    load();
  }, []);

  const handleStorageModeChange = async (mode) => {
    setStorageMode(mode);
    await AsyncStorage.setItem('storage_mode', mode);
    if (mode === 'local') {
      await AsyncStorage.setItem('webdav_readonly', 'false');
      setReadOnly(false);
    }
  };

  const handleSaveWebDAV = async () => {
    if (!webdavURL.trim()) { Alert.alert('Server URL is required'); return; }
    await saveWebDAVConfig({ url: webdavURL.trim(), username: webdavUser.trim(), password: webdavPass });
    await AsyncStorage.setItem('storage_mode', 'webdav');
    setStorageMode('webdav');
    Alert.alert('Saved', 'WebDAV configuration saved.');
  };

  const handleTestConnection = async () => {
    if (!webdavURL.trim()) { Alert.alert('Enter a server URL first'); return; }
    setTesting(true);
    const result = await testConnection({ url: webdavURL.trim(), username: webdavUser.trim(), password: webdavPass });
    setTesting(false);
    setConnStatus(result.ok ? 'ok' : 'error');
    Alert.alert(result.ok ? '✅ Connected' : '❌ Failed', result.message);
  };

  const handleDownload = async () => {
    setSyncing(true);
    const result = await downloadLibrary();
    setSyncing(false);
    await AsyncStorage.setItem('webdav_readonly', result.readOnly ? 'true' : 'false');
    setReadOnly(result.readOnly);
    const ls = await getLastSync();
    setLastSync(ls);
    Alert.alert(result.ok ? '✅ Done' : '❌ Error', result.message);
  };

  const handleUpload = async () => {
    if (readOnly) {
      Alert.alert('Read-only', 'Cannot upload while in offline read-only mode.');
      return;
    }
    setSyncing(true);
    const result = await uploadLibrary();
    setSyncing(false);
    const ls = await getLastSync();
    setLastSync(ls);
    Alert.alert(result.ok ? '✅ Uploaded' : '❌ Error', result.message);
  };

  const handleSaveISBNdb = async () => {
    await AsyncStorage.setItem('isbndb_api_key', isbndbKey.trim());
    Alert.alert('Saved', 'ISBNdb API key saved.');
  };

const handleSaveGoogleKey = async () => {
  await AsyncStorage.setItem('google_books_api_key', googleKey.trim());
  Alert.alert('Saved', 'Google Books API key saved.');
};
  const handleClearWebDAV = () => {
    Alert.alert('Remove WebDAV', 'This will remove your WebDAV configuration.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          await clearWebDAVConfig();
          await handleStorageModeChange('local');
          setWebdavURL(''); setWebdavUser(''); setWebdavPass('');
          setConnStatus(null);
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={{ backgroundColor: C.bg }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Storage mode */}
      <SectionHeader title="Storage" />
      <Card>
        <View style={styles.row}>
          <Text style={[typography.body, { color: C.text, flex: 1 }]}>Local only</Text>
          <Switch
            value={storageMode === 'local'}
            onValueChange={(v) => v && handleStorageModeChange('local')}
            trackColor={{ true: C.accent }}
          />
        </View>
        <Divider />
        <View style={styles.row}>
          <Text style={[typography.body, { color: C.text, flex: 1 }]}>WebDAV sync</Text>
          <Switch
            value={storageMode === 'webdav'}
            onValueChange={(v) => v && handleStorageModeChange('webdav')}
            trackColor={{ true: C.accent }}
          />
        </View>
      </Card>

      {/* WebDAV config */}
      <SectionHeader title="WebDAV configuration" />
      <Card>
        <Input
          label="Server URL"
          value={webdavURL}
          onChangeText={setWebdavURL}
          placeholder="https://cloud.example.com/remote.php/dav/files/user/"
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Input
          label="Username"
          value={webdavUser}
          onChangeText={setWebdavUser}
          placeholder="username"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Input
          label="Password"
          value={webdavPass}
          onChangeText={setWebdavPass}
          placeholder="••••••••"
          secureTextEntry
        />
        <View style={styles.btnRow}>
          <Button
            label="Test connection"
            variant="secondary"
            onPress={handleTestConnection}
            loading={testing}
            style={{ flex: 1 }}
          />
          <Button
            label="Save"
            onPress={handleSaveWebDAV}
            style={{ flex: 1 }}
          />
        </View>
        {connStatus && (
          <Badge
            label={connStatus === 'ok' ? '✅ Connected' : '❌ Connection failed'}
            color={connStatus === 'ok' ? 'success' : 'danger'}
          />
        )}
      </Card>

      {/* Sync controls */}
      <SectionHeader title="Sync" />
      <Card>
        <DetailRow
          label="Last successful upload"
          value={lastSync ? new Date(lastSync.timestamp).toLocaleString() : 'Never'}
        />
        <DetailRow
          label="Mode"
          value={readOnly ? 'Read-only (offline cache)' : storageMode === 'webdav' ? 'WebDAV' : 'Local'}
          accent={readOnly}
        />
        {readOnly && (
          <Text style={[typography.caption, { color: C.warning, marginBottom: 8 }]}>
            ⚠️ Running from offline cache. Connect to your WebDAV server to sync.
          </Text>
        )}
        <View style={styles.btnRow}>
          <Button
            label="⬇ Download"
            variant="secondary"
            onPress={handleDownload}
            loading={syncing}
            style={{ flex: 1 }}
          />
          <Button
            label="⬆ Upload"
            onPress={handleUpload}
            loading={syncing}
            disabled={readOnly}
            style={{ flex: 1 }}
          />
        </View>
        {storageMode === 'webdav' && !readOnly && (
          <Text style={[typography.caption, { color: C.textSecondary, marginTop: 8 }]}>
            The library is automatically uploaded after each edit.
          </Text>
        )}
      </Card>

      {/* API Keys */}
      <SectionHeader title="Book lookup APIs" />
      <Card>
        <DetailRow label="Google Books"  value={googleKey ? 'Enabled (your key)' : 'No key - limited quota'} />
        <DetailRow label="Open Library"  value="Enabled (no key needed)" />
        <Divider />
        <Input
          label="ISBNdb API key (optional)"
          value={isbndbKey}
          onChangeText={setIsbndbKey}
          placeholder="Enter your key…"
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
        />
        <Text style={[typography.caption, { color: C.textSecondary, marginBottom: 12 }]}>
          ISBNdb provides richer data for some books. Get a free key at isbndb.com.
        </Text>
        <Button label="Save ISBNdb key" variant="secondary" onPress={handleSaveISBNdb} />
<Input
  label="Google Books API key (recommended)"
  value={googleKey}
  onChangeText={setGoogleKey}
  placeholder="AIza…"
  autoCapitalize="none"
  autoCorrect={false}
  secureTextEntry
/>
<Text style={[typography.caption, { color: C.textSecondary, marginBottom: 12 }]}>
  Free key from console.cloud.google.com — 1000 requests/day.
</Text>
<Button label="Save Google Books key" variant="secondary" onPress={handleSaveGoogleKey} />
      </Card>

      {/* Danger zone */}
      {storageMode === 'webdav' && (
        <>
          <SectionHeader title="Danger zone" />
          <Button
            label="Remove WebDAV configuration"
            variant="danger"
            onPress={handleClearWebDAV}
          />
        </>
      )}

      <View style={{ height: 48 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: 48 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
});
