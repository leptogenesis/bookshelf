// src/screens/EditScreen.js
import React, { useState, useCallback } from 'react';
import {
  View, ScrollView, StyleSheet, Alert, TouchableOpacity, Text,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getBookById, updateBook } from '../db/database';
import { uploadLibrary } from '../services/webdavSync';
import { useTheme, typography, spacing } from '../components/theme';
import { Input, Button, SectionHeader } from '../components/ui';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function EditScreen({ route, navigation }) {
  const { bookId } = route.params;
  const C = useTheme();
  const [saving, setSaving] = useState(false);

  const [fields, setFields] = useState({
    title:        '',
    author:       '',
    isbn13:       '',
    isbn10:       '',
    barcode:      '',
    deweyDecimal: '',
    locCallNumber: '',
    location:     '',
    loanTo:       '',
    loanDate:     '',
    synopsis:     '',
    coverUrl:     '',
  });

  useFocusEffect(
    useCallback(() => {
      getBookById(bookId).then((book) => {
        if (book) setFields({
          title:        book.title        || '',
          author:       book.author       || '',
          isbn13:       book.isbn13       || '',
          isbn10:       book.isbn10       || '',
          barcode:      book.barcode      || '',
          deweyDecimal: book.deweyDecimal || '',
          locCallNumber: book.locCallNumber || '',
          location:     book.location     || '',
          loanTo:       book.loanTo       || '',
          loanDate:     book.loanDate     || '',
          synopsis:     book.synopsis     || '',
          coverUrl:     book.coverUrl     || '',
        });
      });
    }, [bookId])
  );

  const set = (key) => (value) => setFields((f) => ({ ...f, [key]: value }));

  const handleSave = async () => {
    if (!fields.title.trim()) {
      Alert.alert('Title required', 'Please enter a title for the book.');
      return;
    }
    setSaving(true);
    try {
      await updateBook({ id: bookId, ...fields });
      const mode = await AsyncStorage.getItem('storage_mode');
      if (mode === 'webdav') await uploadLibrary();
      navigation.goBack();
    } catch (e) {
      Alert.alert('Save failed', e.message);
    } finally {
      setSaving(false);
    }
  };

  React.useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity onPress={handleSave} style={{ marginRight: 4 }}>
          <Text style={{ fontSize: 15, color: C.accent, fontWeight: '600' }}>
            {saving ? 'Saving…' : 'Save'}
          </Text>
        </TouchableOpacity>
      ),
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation, C.accent, saving, fields]);

  return (
    <ScrollView
      style={{ backgroundColor: C.bg }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <SectionHeader title="Book info" />
      <Input label="Title *"    value={fields.title}  onChangeText={set('title')}  placeholder="Book title" />
      <Input label="Author"     value={fields.author} onChangeText={set('author')} placeholder="Author name" />
      <Input label="Synopsis"   value={fields.synopsis} onChangeText={set('synopsis')} placeholder="Brief description" multiline numberOfLines={4} style={{ minHeight: 90, textAlignVertical: 'top' }} />
      <Input label="Cover URL"  value={fields.coverUrl} onChangeText={set('coverUrl')} placeholder="https://…" keyboardType="url" autoCapitalize="none" />

      <SectionHeader title="Identifiers" />
      <Input label="ISBN-13"  value={fields.isbn13}  onChangeText={set('isbn13')}  placeholder="978-…" keyboardType="numeric" />
      <Input label="ISBN-10"  value={fields.isbn10}  onChangeText={set('isbn10')}  placeholder="0-…"   keyboardType="numeric" />
      <Input label="Barcode"  value={fields.barcode} onChangeText={set('barcode')} placeholder="Barcode number" keyboardType="numeric" />

      <SectionHeader title="Classification" />
      <Input label="Dewey decimal" value={fields.deweyDecimal} onChangeText={set('deweyDecimal')} placeholder="e.g. 813.54" keyboardType="default" />
      <Input label="LoC call number" value={fields.locCallNumber} onChangeText={set('locCallNumber')} placeholder="e.g. PS3553.A45" keyboardType="default" />

      <SectionHeader title="Location & loan" />
      <Input label="Location on shelf" value={fields.location} onChangeText={set('location')} placeholder="e.g. Study, top shelf" />
      <Input label="On loan to"        value={fields.loanTo}   onChangeText={set('loanTo')}   placeholder="Person's name (or leave empty)" />
      <Input label="Loan date"         value={fields.loanDate} onChangeText={set('loanDate')} placeholder="YYYY-MM-DD" />

      <View style={{ height: spacing.lg }} />
      <Button label="Save changes" onPress={handleSave} loading={saving} />
      <Button
        label="Cancel"
        variant="secondary"
        onPress={() => navigation.goBack()}
        style={{ marginTop: spacing.sm }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: 48 },
});
