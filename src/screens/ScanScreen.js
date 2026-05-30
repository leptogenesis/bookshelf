// src/screens/ScanScreen.js
import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Alert,
  TouchableOpacity, Modal, ActivityIndicator, Image,
} from 'react-native';
import { Camera } from 'react-native-camera-kit';
import { useTheme, typography, spacing, radius } from '../components/theme';
import { Button, Input, Badge, Card, ModalSheet } from '../components/ui';
import { findByBarcode, insertBook } from '../db/database';
import { lookupBook } from '../services/bookLookup';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SCAN_COOLDOWN = 2000;

export default function ScanScreen({ navigation }) {
  const C = useTheme();
  const lastScan = useRef(0);

  const [tab, setTab]               = useState('scan');
  const [searching, setSearching]   = useState(false);
  const [candidates, setCandidates] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [pendingBook, setPendingBook] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [location, setLocation]     = useState('');
  const [readOnly, setReadOnly]     = useState(false);
  const [scanActive, setScanActive] = useState(true);

  const [manualISBN,   setManualISBN]   = useState('');
  const [manualTitle,  setManualTitle]  = useState('');
  const [manualAuthor, setManualAuthor] = useState('');

  React.useEffect(() => {
    AsyncStorage.getItem('webdav_readonly').then((v) => setReadOnly(v === 'true'));
  }, []);

  // ─── Barcode handler ──────────────────────────────────────────────────────

  const onBarcode = async (event) => {
    if (!scanActive) return;
    const now = Date.now();
    if (now - lastScan.current < SCAN_COOLDOWN) return;
    lastScan.current = now;
    const code = event.nativeEvent?.codeStringValue;
    if (!code) return;
    setScanActive(false);
    await processQuery(code.replace(/-/g, ''), true);
  };

  // ─── Core flow ────────────────────────────────────────────────────────────

  const handleManualSearch = async () => {
    const isbn = manualISBN.replace(/-/g, '').trim();
    const q    = isbn || [manualTitle, manualAuthor].filter(Boolean).join(' ');
    if (!q) { Alert.alert('Enter at least an ISBN or title'); return; }
    await processQuery(q, !!isbn);
  };

  const processQuery = async (query, isISBN) => {
    setSearching(true);
    try {
      if (isISBN) {
        const found = await findByBarcode(query);
        if (found) {
          setSearching(false);
          Alert.alert(
            'Already in your library',
            `"${found.title}" by ${found.author || 'unknown'} is already in your library.`,
            [
              { text: 'View book', onPress: () => navigation.navigate('Detail', { bookId: found.id }) },
              { text: 'OK', onPress: () => setScanActive(true) },
            ]
          );
          return;
        }
      }

      if (readOnly) {
        Alert.alert(
          'Read-only mode',
          'The app is running in offline mode. New books cannot be added until the server is reachable.',
          [{ text: 'OK', onPress: () => setScanActive(true) }]
        );
        setSearching(false);
        return;
      }

const googleApiKey = await AsyncStorage.getItem('google_books_api_key').catch(() => '');
const results = await lookupBook(query, isISBN, googleApiKey || '');
      setSearching(false);

if (results.length === 0) {
  Alert.alert(
    'Not found',
    `No books found for "${query}". You can enter the details manually.`,
    [
      {
        text: 'Enter manually',
        onPress: () => {
          setSearching(false);
          setScanActive(true);
          if (isISBN) {
            setManualISBN(query);
            setManualTitle('');
            setManualAuthor('');
          } else {
            setManualISBN('');
            setManualTitle(query);
          }
          setTab('manual');
        },
      },
      {
        text: 'Cancel',
        onPress: () => {
          setSearching(false);
          setScanActive(true);
        },
      },
    ]
  );
  return;
}


      if (results.length === 1) {
        openAddModal(results[0]);
      } else {
        setCandidates(results);
        setShowResults(true);
      }
    } catch (e) {
      setSearching(false);
      Alert.alert('Error', e.message);
      setScanActive(true);
    }
  };

  const openAddModal = (book) => {
    setPendingBook(book);
    setLocation('');
    setShowResults(false);
    setShowAddModal(true);
  };

  const confirmAdd = async () => {
    if (!pendingBook) return;
    try {
      await insertBook({ ...pendingBook, location });
      setShowAddModal(false);
      setPendingBook(null);
      setManualISBN(''); setManualTitle(''); setManualAuthor('');
      setScanActive(true);
      Alert.alert('Added!', `"${pendingBook.title}" has been added to your library.`, [
        { text: 'View', onPress: async () => {
          const found = await findByBarcode(pendingBook.barcode || pendingBook.isbn13);
          if (found) navigation.navigate('Detail', { bookId: found.id });
        }},
        { text: 'OK' },
      ]);
    } catch (e) {
      Alert.alert('Error saving book', e.message);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <View style={[styles.container, { backgroundColor: C.bg }]}>
      {/* Tab switcher */}
      <View style={[styles.tabs, { borderBottomColor: C.border }]}>
        {['scan', 'manual'].map((t) => (
          <TouchableOpacity
            key={t}
            onPress={() => setTab(t)}
            style={[styles.tab, { borderBottomColor: tab === t ? C.accent : 'transparent' }]}
          >
            <Text style={[typography.body, { color: tab === t ? C.accent : C.textSecondary, fontWeight: tab === t ? '600' : '400' }]}>
              {t === 'scan' ? '📷 Scan barcode' : '⌨️ Enter manually'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Scan tab */}
      {tab === 'scan' && (
        <View style={styles.cameraContainer}>
          <Camera
            style={StyleSheet.absoluteFill}
            scanBarcode={scanActive && !searching}
            onReadCode={onBarcode}
            showFrame={true}
            laserColor={C.accent}
            frameColor={C.accent}
          />
          {searching && (
            <View style={styles.searchingOverlay}>
              <ActivityIndicator color="#fff" size="large" />
              <Text style={styles.searchingText}>Searching…</Text>
            </View>
          )}
          <View style={styles.hintBox}>
            <Text style={styles.hintText}>Point camera at a book barcode</Text>
          </View>
        </View>
      )}

      {/* Manual tab */}
      {tab === 'manual' && (
        <ScrollView contentContainerStyle={styles.manualContent} keyboardShouldPersistTaps="handled">
          <Card>
            <Text style={[typography.h3, { color: C.text, marginBottom: spacing.md }]}>Book lookup</Text>
            <Input label="ISBN / Barcode" value={manualISBN} onChangeText={setManualISBN} placeholder="978-…" keyboardType="numeric" />
            <Text style={[typography.caption, { color: C.textSecondary, textAlign: 'center', marginBottom: spacing.md }]}>— or —</Text>
            <Input label="Title"  value={manualTitle}  onChangeText={setManualTitle}  placeholder="Book title" />
            <Input label="Author" value={manualAuthor} onChangeText={setManualAuthor} placeholder="Author name" />
            <Button label="Search & Add" onPress={handleManualSearch} loading={searching} />
<Button
  label="Add without searching"
  variant="secondary"
  onPress={() => {
    if (!manualTitle.trim()) {
      Alert.alert('Title required', 'Please enter at least a title.');
      return;
    }
    openAddModal({
      title:         manualTitle.trim(),
      author:        manualAuthor.trim(),
      isbn13:        manualISBN.length === 13 ? manualISBN : '',
      isbn10:        manualISBN.length === 10 ? manualISBN : '',
      barcode:       manualISBN.trim(),
      synopsis:      '',
      deweyDecimal:  '',
      locCallNumber: '',
      coverUrl:      null,
      publishedDate: '',
      publisher:     '',
      source:        'Manual entry',
    });
  }}
  style={{ marginTop: 8 }}
/>
          </Card>
          {readOnly && (
            <Card style={{ marginTop: spacing.sm }}>
              <Text style={[typography.caption, { color: C.warning }]}>
                ⚠️ Offline read-only mode. New books cannot be added until WebDAV is reachable.
              </Text>
            </Card>
          )}
        </ScrollView>
      )}

      {/* Results sheet */}
      <ModalSheet visible={showResults} onClose={() => { setShowResults(false); setScanActive(true); }}>
        <Text style={[typography.h3, { color: C.text, marginBottom: 4 }]}>Multiple editions found</Text>
        <Text style={[typography.caption, { color: C.textSecondary, marginBottom: 16 }]}>Select the correct edition to add</Text>
<ScrollView style={{ maxHeight: 360 }}>
  {candidates.map((item, i) => (
    <TouchableOpacity
      key={String(i)}
      onPress={() => openAddModal(item)}
      style={[styles.resultItem, { borderColor: C.border, backgroundColor: C.bgSecondary }]}
    >
      {item.coverUrl
        ? <Image source={{ uri: item.coverUrl }} style={styles.resultCover} />
        : <View style={[styles.resultCoverPlaceholder, { backgroundColor: C.bgTertiary }]}><Text style={{ fontSize: 20 }}>📖</Text></View>
      }
      <View style={{ flex: 1 }}>
        <Text style={[typography.body, { color: C.text, fontWeight: '500' }]} numberOfLines={2}>{item.title}</Text>
        <Text style={[typography.caption, { color: C.textSecondary }]}>{item.author}</Text>
        <Text style={[typography.caption, { color: C.textTertiary }]}>{item.publishedDate}  ·  {item.source}{item.isbn13 ? `  ·  ${item.isbn13}` : ''}</Text>
        <Text style={[typography.caption, { color: C.textTertiary }]}> {item.locCallNumber ? `  ·  ${item.locCallNumber}` : ''}{item.deweyDecimal ? `  ·  ${item.deweyDecimal}` : ''}</Text>
      </View>
    </TouchableOpacity>
  ))}
</ScrollView>
        <Button label="Cancel" variant="secondary" onPress={() => { setShowResults(false); setScanActive(true); }} style={{ marginTop: 12 }} />
      </ModalSheet>

      {/* Add confirmation sheet */}
{/* Add / Manual entry sheet */}
<ModalSheet
  visible={showAddModal}
  onClose={() => { setShowAddModal(false); setScanActive(true); }}
>
  <ScrollView style={{ maxHeight: 480 }} keyboardShouldPersistTaps="handled">
    {pendingBook && (
      <>
        <Text style={[typography.h3, { color: C.text }]}>
          {pendingBook.source === 'Manual entry' ? 'Add book manually' : pendingBook.title}
        </Text>
        <Text style={[typography.caption, { color: C.textSecondary, marginBottom: 16 }]}>
          {pendingBook.source === 'Manual entry'
            ? 'Fill in the details below'
            : `${pendingBook.author}  ·  ${pendingBook.publishedDate}`}
        </Text>

        {pendingBook.source === 'Manual entry' ? (
          <>
            <Input label="Title *"        value={pendingBook.title}        onChangeText={(v) => setPendingBook({...pendingBook, title: v})}        placeholder="Book title" />
            <Input label="Author"         value={pendingBook.author}       onChangeText={(v) => setPendingBook({...pendingBook, author: v})}       placeholder="Author name" />
            <Input label="ISBN-13"        value={pendingBook.isbn13}       onChangeText={(v) => setPendingBook({...pendingBook, isbn13: v, barcode: v})} placeholder="978-…" keyboardType="numeric" />
            <Input label="Publisher"      value={pendingBook.publisher}    onChangeText={(v) => setPendingBook({...pendingBook, publisher: v})}    placeholder="Publisher" />
            <Input label="Year"           value={pendingBook.publishedDate} onChangeText={(v) => setPendingBook({...pendingBook, publishedDate: v})} placeholder="2024" keyboardType="numeric" />
            <Input label="Dewey decimal"  value={pendingBook.deweyDecimal} onChangeText={(v) => setPendingBook({...pendingBook, deweyDecimal: v})} placeholder="e.g. 823.33" />
            <Input label="LoC call number" value={pendingBook.locCallNumber} onChangeText={(v) => setPendingBook({...pendingBook, locCallNumber: v})} placeholder="e.g. PR2823.A2" />
            <Input label="Synopsis"       value={pendingBook.synopsis}     onChangeText={(v) => setPendingBook({...pendingBook, synopsis: v})}     placeholder="Brief description…" multiline numberOfLines={3} style={{ minHeight: 70, textAlignVertical: 'top' }} />
          </>
        ) : (
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
            {pendingBook.deweyDecimal  ? <Badge label={pendingBook.deweyDecimal}  /> : null}
            {pendingBook.locCallNumber ? <Badge label={pendingBook.locCallNumber} color="info" /> : null}
            {pendingBook.source        ? <Badge label={pendingBook.source}        color="default" /> : null}
          </View>
        )}

        <Input
          label="Location on shelf"
          value={location}
          onChangeText={setLocation}
          placeholder="e.g. Living room, shelf 2"
        />
        <Button label="Add to library" onPress={confirmAdd} />
        <Button
          label="Cancel"
          variant="secondary"
          onPress={() => { setShowAddModal(false); setScanActive(true); }}
          style={{ marginTop: 8 }}
        />
      </>
    )}
  </ScrollView>
</ModalSheet>
          </View>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1 },
  tabs:         { flexDirection: 'row', borderBottomWidth: 0.5 },
  tab:          { flex: 1, paddingVertical: 14, alignItems: 'center', borderBottomWidth: 2 },
  cameraContainer: { flex: 1 },
  searchingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  searchingText: { color: '#fff', fontSize: 16 },
  hintBox: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  hintText: { color: 'rgba(255,255,255,0.85)', fontSize: 14 },
  manualContent: { padding: spacing.lg },
  resultItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    padding: 12, borderRadius: radius.md, borderWidth: 0.5, marginBottom: 8,
  },
  resultCover: { width: 44, height: 62, borderRadius: 5 },
  resultCoverPlaceholder: { width: 44, height: 62, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
});
