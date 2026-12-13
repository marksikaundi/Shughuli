import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, SectionList, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Night } from '@/constants/night';
import { useCopy } from '@/lib/settings-copy';
import { defaultZoneMatches, deviceTimeZone, timeZoneCity, timeZoneOffset, timeZoneSections } from '@/lib/time-zones';

export function TimeZoneSheet({
  visible,
  selected,
  onClose,
  onSelect,
}: {
  visible: boolean;
  selected: string;
  onClose: () => void;
  onSelect: (timeZone: string) => void;
}) {
  const text = useCopy();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [wasOpen, setWasOpen] = useState(visible);
  if (visible !== wasOpen) {
    setWasOpen(visible);
    if (visible) setQuery('');
  }
  const device = deviceTimeZone();
  const sections = useMemo(() => (visible ? timeZoneSections(query) : []), [query, visible]);
  const showDefault = defaultZoneMatches(query, device, text.deviceTimezone);
  const deviceOffset = timeZoneOffset(device);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable accessibilityRole="button" accessibilityLabel={text.close} style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { height: Math.round(height * 0.82), paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Text style={styles.title}>{text.timezone}</Text>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={text.searchTasks}
            placeholderTextColor={Night.faint}
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
            style={styles.search}
          />
          <SectionList
            sections={sections}
            keyExtractor={(id) => id}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            stickySectionHeadersEnabled
            style={styles.list}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={
              showDefault ? (
                <ZoneRow
                  label={text.deviceTimezone}
                  detail={[timeZoneCity(device), deviceOffset].filter(Boolean).join(' · ')}
                  selected={selected === ''}
                  onPress={() => onSelect('')}
                />
              ) : undefined
            }
            renderSectionHeader={({ section }) => (
              <Text style={styles.section}>{section.title}</Text>
            )}
            renderItem={({ item }) => (
              <ZoneRow
                label={timeZoneCity(item)}
                detail={timeZoneOffset(item)}
                selected={selected === item}
                onPress={() => onSelect(item)}
              />
            )}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function ZoneRow({ label, detail, selected, onPress }: { label: string; detail?: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.rowText}>
        <Text style={styles.label}>{label}</Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
      {selected ? <Icon name="check" size={16} color={Night.accent} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    backgroundColor: Night.row,
    paddingTop: 16,
  },
  title: {
    paddingHorizontal: 16,
    color: Night.text,
    fontSize: 18,
    fontWeight: 700,
  },
  search: {
    marginTop: 12,
    marginHorizontal: 16,
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: Night.bg,
    color: Night.text,
    fontSize: 16,
  },
  list: {
    flex: 1,
    marginTop: 8,
  },
  listContent: {
    paddingBottom: 12,
  },
  section: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
    backgroundColor: Night.row,
    color: Night.muted,
    fontSize: 13,
    fontWeight: 700,
  },
  row: {
    minHeight: 52,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  label: {
    color: Night.text,
    fontSize: 16,
    fontWeight: 600,
  },
  detail: {
    color: Night.muted,
    fontSize: 13,
    fontWeight: 500,
  },
  pressed: {
    opacity: 0.72,
  },
});
