// src/screens/LibraryScreen.js
import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TextInput, TouchableOpacity,
  StyleSheet, StatusBar, RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getAllBooks, searchBooks } from '../db/database';
import { useTheme, typography, spacing, radius } from '../components/theme';
import { BookCard, EmptyState } from '../components/ui';

export default function LibraryScreen({ navigation }) {
  const C = useTheme();
  const [books, setBooks]           = useState([]);
  const [query, setQuery]           = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter]         = useState('all');

  const load = useCallback(async (q = query) => {
    try {
      const result = q.trim()
        ? await searchBooks(q.trim())
        : await getAllBooks();
      setBooks(Array.isArray(result) ? result : []);
    } catch (e) {
      console.warn('load error:', e.message);
      setBooks([]);
    }
  }, [query]);

  useFocusEffect(
    useCallback(() => { load(); }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const filtered = books.filter((b) => {
    if (filter === 'loaned')    return !!b.loanTo;
    if (filter === 'available') return !b.loanTo;
    return true;
  });

  const loanedCount    = books.filter((b) => !!b.loanTo).length;
  const availableCount = books.filter((b) => !b.loanTo).length;

  return (
    <View style={[styles.container, { backgroundColor: C.bg }]}>
      <StatusBar
        barStyle={C.bg === '#FFFFFF' ? 'dark-content' : 'light-content'}
        backgroundColor={C.bg}
      />
      <View style={[styles.header, { borderBottomColor: C.border }]}>
        <Text style={[typography.h1, { color: C.text }]}>My Library</Text>
        <Text style={[typography.caption, { color: C.textSecondary }]}>
          {books.length} book{books.length !== 1 ? 's' : ''}
        </Text>
      </View>
      <View style={[styles.searchRow, { backgroundColor: C.bgSecondary, borderColor: C.border }]}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          value={query}
          onChangeText={(v) => { setQuery(v); load(v); }}
          placeholder="Title, author, ISBN…"
          placeholderTextColor={C.textTertiary}
          style={[styles.searchInput, { color: C.text }]}
          returnKeyType="search"
        />
      </View>
      <View style={styles.chips}>
        {[
          { key: 'all',       label: `All (${books.length})` },
          { key: 'available', label: `Available (${availableCount})` },
          { key: 'loaned',    label: `On loan (${loanedCount})` },
        ].map((chip) => (
          <TouchableOpacity
            key={chip.key}
            onPress={() => setFilter(chip.key)}
            style={[
              styles.chip,
              {
                backgroundColor: filter === chip.key ? C.accent : C.bgSecondary,
                borderColor:     filter === chip.key ? 'transparent' : C.border,
              },
            ]}
          >
            <Text style={[
              typography.caption,
              { color: filter === chip.key ? '#fff' : C.textSecondary, fontWeight: '500' },
            ]}>
              {chip.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <ScrollView
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {filtered.length === 0 ? (
          <EmptyState
            icon={query ? '🔎' : '📚'}
            title={query ? 'No books found' : 'Your library is empty'}
            subtitle={
              query
                ? 'Try a different search term'
                : 'Tap the Scan tab to add your first book'
            }
          />
        ) : (
          filtered.map((item) => (
            <BookCard
              key={String(item.id)}
              book={item}
              onPress={() => navigation.navigate('Detail', { bookId: item.id })}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg + 8,
    paddingBottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    borderBottomWidth: 0.5,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 0.5,
    height: 42,
    gap: 8,
  },
  searchIcon: { fontSize: 16 },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
  chips: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: 0.5,
  },
  list: {
    padding: spacing.lg,
    paddingTop: spacing.sm,
  },
});