// src/components/ui.js
import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator, TextInput, Image,
} from 'react-native';
import { useTheme, typography, spacing, radius } from './theme';

// ─── Button ───────────────────────────────────────────────────────────────────

export const Button = ({
  label, onPress, variant = 'primary', loading = false,
  icon, style, disabled = false,
}) => {
  const C = useTheme();
  const isPrimary = variant === 'primary';
  const isDanger  = variant === 'danger';
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.75}
      style={[
        styles.btn,
        {
          backgroundColor: isPrimary
            ? C.accent
            : isDanger
            ? C.dangerBg
            : C.bgSecondary,
          borderColor: isPrimary ? 'transparent' : isDanger ? C.danger : C.border,
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={isPrimary ? '#fff' : C.text} size="small" />
      ) : (
        <Text
          style={[
            styles.btnLabel,
            {
              color: isPrimary ? '#fff' : isDanger ? C.danger : C.text,
            },
          ]}
        >
          {icon ? `${icon}  ` : ''}{label}
        </Text>
      )}
    </TouchableOpacity>
  );
};

// ─── IconButton ───────────────────────────────────────────────────────────────

export const IconButton = ({ icon, onPress, color, size = 24 }) => {
  const C = useTheme();
  return (
    <TouchableOpacity onPress={onPress} style={styles.iconBtn} activeOpacity={0.6}>
      <Text style={{ fontSize: size, color: color || C.textSecondary }}>{icon}</Text>
    </TouchableOpacity>
  );
};

// ─── Input ────────────────────────────────────────────────────────────────────

export const Input = ({ label, style, containerStyle, ...props }) => {
  const C = useTheme();
  return (
    <View style={[{ marginBottom: spacing.md }, containerStyle]}>
      {label && (
        <Text style={[typography.label, { color: C.textSecondary, marginBottom: 4 }]}>
          {label}
        </Text>
      )}
      <TextInput
        placeholderTextColor={C.textTertiary}
        style={[
          styles.input,
          {
            backgroundColor: C.bgSecondary,
            borderColor: C.border,
            color: C.text,
          },
          style,
        ]}
        {...props}
      />
    </View>
  );
};

// ─── Badge ────────────────────────────────────────────────────────────────────

export const Badge = ({ label, color = 'default' }) => {
  const C = useTheme();
  const MAP = {
    default: { bg: C.bgTertiary,  text: C.textSecondary },
    info:    { bg: C.accentBg,    text: C.accentText },
    warning: { bg: C.warningBg,   text: C.warning },
    success: { bg: C.successBg,   text: C.success },
    danger:  { bg: C.dangerBg,    text: C.danger },
  };
  const { bg, text } = MAP[color] || MAP.default;
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: text }]}>{label}</Text>
    </View>
  );
};

// ─── BookCard ─────────────────────────────────────────────────────────────────

export const BookCard = ({ book, onPress }) => {
  const C = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.72}
      style={[styles.bookCard, { backgroundColor: C.card, borderColor: C.border }]}
    >
      <View style={[styles.coverPlaceholder, { backgroundColor: C.bgSecondary }]}>
        {book.coverUrl ? (
          <Image
            source={{ uri: book.coverUrl }}
            style={styles.coverImage}
            resizeMode="cover"
          />
        ) : (
          <Text style={{ fontSize: 28 }}>📖</Text>
        )}
      </View>
      <View style={styles.bookInfo}>
        <Text
          style={[typography.h3, { color: C.text }]}
          numberOfLines={2}
        >
          {book.title}
        </Text>
        <Text style={[typography.caption, { color: C.textSecondary, marginTop: 2 }]}>
          {book.author || 'Unknown author'}
        </Text>
        <View style={styles.badgeRow}>
          {book.location ? (
            <Badge label={`📍 ${book.location}`} color="info" />
          ) : null}
          {book.loanTo ? (
            <Badge label={`👤 ${book.loanTo}`} color="warning" />
          ) : null}
          {book.deweyDecimal ? (
            <Badge label={book.deweyDecimal} color="default" />
          ) : null}
          {book.locCallNumber ? (
            <Badge label={book.locCallNumber} color="default" />
          ) : null}
        </View>
      </View>
    </TouchableOpacity>
  );
};

// ─── SectionHeader ────────────────────────────────────────────────────────────

export const SectionHeader = ({ title }) => {
  const C = useTheme();
  return (
    <Text style={[typography.label, { color: C.textSecondary, marginBottom: 8, marginTop: 16 }]}>
      {title}
    </Text>
  );
};

// ─── DetailRow ────────────────────────────────────────────────────────────────

export const DetailRow = ({ label, value, accent = false }) => {
  const C = useTheme();
  return (
    <View style={[styles.detailRow, { borderBottomColor: C.border }]}>
      <Text style={[typography.caption, { color: C.textSecondary, flex: 1 }]}>{label}</Text>
      <Text
        style={[
          typography.caption,
          { color: accent ? C.accent : C.text, flex: 2, textAlign: 'right' },
        ]}
      >
        {value || '—'}
      </Text>
    </View>
  );
};

// ─── EmptyState ───────────────────────────────────────────────────────────────

export const EmptyState = ({ icon = '📚', title, subtitle }) => {
  const C = useTheme();
  return (
    <View style={styles.emptyState}>
      <Text style={styles.emptyIcon}>{icon}</Text>
      <Text style={[typography.h3, { color: C.text, textAlign: 'center' }]}>{title}</Text>
      {subtitle && (
        <Text
          style={[typography.caption, { color: C.textSecondary, textAlign: 'center', marginTop: 6 }]}
        >
          {subtitle}
        </Text>
      )}
    </View>
  );
};

// ─── Card ─────────────────────────────────────────────────────────────────────

export const Card = ({ children, style }) => {
  const C = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: C.card, borderColor: C.border },
        style,
      ]}
    >
      {children}
    </View>
  );
};

// ─── Divider ──────────────────────────────────────────────────────────────────

export const Divider = () => {
  const C = useTheme();
  return <View style={[styles.divider, { backgroundColor: C.border }]} />;
};

// ─── BottomSheet placeholder ──────────────────────────────────────────────────

export const ModalSheet = ({ children, visible, onClose }) => {
  const C = useTheme();
  if (!visible) return null;
  return (
    <TouchableOpacity
      activeOpacity={1}
      onPress={onClose}
      style={styles.overlay}
    >
      <TouchableOpacity
        activeOpacity={1}
        style={[styles.sheet, { backgroundColor: C.bg }]}
      >
        <View style={[styles.sheetHandle, { backgroundColor: C.border }]} />
        {children}
      </TouchableOpacity>
    </TouchableOpacity>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: radius.md,
    borderWidth: 0.5,
    minHeight: 46,
  },
  btnLabel: {
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
  },
  iconBtn: {
    padding: 6,
  },
  input: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 0.5,
    fontSize: 15,
    minHeight: 44,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
    marginRight: 4,
    marginTop: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '500',
  },
  bookCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 0.5,
    marginBottom: 8,
    gap: 12,
  },
  coverPlaceholder: {
    width: 48,
    height: 68,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    overflow: 'hidden',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  bookInfo: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 2,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    gap: 8,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    gap: 8,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 8,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: 0.5,
    padding: 16,
    marginBottom: 12,
  },
  divider: {
    height: 0.5,
    marginVertical: 12,
  },
  overlay: {
    position: 'absolute',
    inset: 0,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
    zIndex: 100,
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 36,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
});
