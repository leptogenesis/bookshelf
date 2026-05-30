// src/screens/DetailScreen.js
import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet, Alert, Image,
  TouchableOpacity,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getBookById, deleteBook } from '../db/database';
import { uploadLibrary } from '../services/webdavSync';
import { useTheme, typography, spacing, radius } from '../components/theme';
import { Button, DetailRow, Badge, SectionHeader, Divider } from '../components/ui';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function DetailScreen({ route, navigation }) {
  const { bookId } = route.params;
  const C = useTheme();
  const [book, setBook]     = useState(null);
  const [readOnly, setReadOnly] = useState(false);
  const [syncing, setSyncing]   = useState(false);

  useFocusEffect(
    useCallback(() => {
      getBookById(bookId).then(setBook);
      AsyncStorage.getItem('webdav_readonly').then((v) => setReadOnly(v === 'true'));
    }, [bookId])
  );

  const handleDelete = () => {
    Alert.alert(
      'Delete book',
      `Remove "${book?.title}" from your library?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteBook(bookId);
            // Auto-upload if WebDAV enabled
            const mode = await AsyncStorage.getItem('storage_mode');
            if (mode === 'webdav') {
              setSyncing(true);
              await uploadLibrary();
              setSyncing(false);
            }
            navigation.goBack();
          },
        },
      ]
    );
  };

  const handleEdit = () => {
    navigation.navigate('Edit', { bookId });
  };

  React.useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () =>
        !readOnly ? (
          <TouchableOpacity onPress={handleEdit} style={{ marginRight: 4 }}>
            <Text style={{ fontSize: 15, color: C.accent, fontWeight: '500' }}>Edit</Text>
          </TouchableOpacity>
        ) : null,
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation, C.accent, readOnly, book]);

  if (!book) {
    return (
      <View style={[styles.center, { backgroundColor: C.bg }]}>
        <Text style={{ color: C.textSecondary }}>Loading…</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: C.bg }}
      contentContainerStyle={styles.content}
    >
      {/* Cover + title */}
      <View style={styles.hero}>
        {book.coverUrl ? (
          <Image
            source={{ uri: book.coverUrl }}
            style={styles.cover}
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.coverPlaceholder, { backgroundColor: C.bgSecondary }]}>
            <Text style={{ fontSize: 52 }}>📖</Text>
          </View>
        )}
        <Text style={[typography.h2, { color: C.text, textAlign: 'center', marginTop: 16 }]}>
          {book.title}
        </Text>
        <Text style={[typography.body, { color: C.textSecondary, textAlign: 'center', marginTop: 4 }]}>
          {book.author || 'Unknown author'}
        </Text>

        <View style={styles.badges}>
          {book.loanTo ? (
            <Badge label={`On loan to ${book.loanTo}`} color="warning" />
          ) : (
            <Badge label="Available" color="success" />
          )}
          {book.deweyDecimal ? (
            <Badge label={`Dewey ${book.deweyDecimal}`} color="default" />
          ) : null}
          {book.locCallNumber ? (
            <Badge label={`LoC ${book.locCallNumber}`} color="default" />
          ) : null}
        </View>
      </View>

      <Divider />

      {/* Details */}
      <SectionHeader title="Details" />
      <DetailRow label="ISBN-13"         value={book.isbn13}        />
      <DetailRow label="ISBN-10"         value={book.isbn10}        />
      <DetailRow label="Barcode"         value={book.barcode}       />
      <DetailRow label="Dewey decimal"   value={book.deweyDecimal}  />
      <DetailRow label="LoC call number"   value={book.locCallNumber}  />
      <DetailRow label="Location"        value={book.location}      />
      <DetailRow label="Added"           value={book.addedAt ? new Date(book.addedAt).toLocaleDateString() : '—'} />
      <DetailRow label="Last updated"    value={book.updatedAt ? new Date(book.updatedAt).toLocaleDateString() : '—'} />

      {/* Loan */}
      <SectionHeader title="Loan status" />
      <DetailRow
        label="On loan to"
        value={book.loanTo || 'Not on loan'}
        accent={!!book.loanTo}
      />
      {book.loanDate ? (
        <DetailRow label="Loan date" value={new Date(book.loanDate).toLocaleDateString()} />
      ) : null}

      {/* Synopsis */}
      {book.synopsis ? (
        <>
          <SectionHeader title="Synopsis" />
          <Text style={[typography.body, { color: C.textSecondary, lineHeight: 22 }]}>
            {book.synopsis}
          </Text>
        </>
      ) : null}

      <Divider />

      {/* Actions */}
      {!readOnly && (
        <>
          <Button
            label="Edit book"
            variant="secondary"
            onPress={handleEdit}
            icon="✏️"
            style={{ marginBottom: spacing.sm }}
          />
          <Button
            label={syncing ? 'Deleting…' : 'Delete book'}
            variant="danger"
            onPress={handleDelete}
            loading={syncing}
            icon="🗑️"
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: 48 },
  center:  { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hero:    { alignItems: 'center', paddingBottom: 16 },
  cover: {
    width: 120,
    height: 170,
    borderRadius: 8,
  },
  coverPlaceholder: {
    width: 120,
    height: 170,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badges: { flexDirection: 'row', gap: 6, marginTop: 12, flexWrap: 'wrap', justifyContent: 'center' },
});
