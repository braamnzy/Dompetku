import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity,
  TextInput, KeyboardAvoidingView, Platform, ScrollView
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../theme/colors';
import { DateScheduler } from '../../services/DateScheduler';

interface DayOption {
  date: string;
  dayName: string;
  shortDate: string;
}

interface QuickInputModalProps {
  visible: boolean;
  onClose: () => void;
  periodDays?: DayOption[];
  isExtraIncome?: boolean;
  onSubmit: (data: {
    type: 'makan' | 'jajan' | 'lain' | 'dadakan';
    session: 'pagi' | 'siang' | 'malam';
    name: string;
    amount: number;
    selectedDate: string;
    customTime: string;
  }) => void;
}

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const QuickInputModal = ({
  visible,
  onClose,
  periodDays = [],
  isExtraIncome = false,
  onSubmit,
}: QuickInputModalProps) => {
  const [type, setType] = useState<'makan' | 'jajan' | 'lain' | 'dadakan'>('makan');
  const [session, setSession] = useState<'pagi' | 'siang' | 'malam'>('siang');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');

  const [showTimePicker, setShowTimePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [customTime, setCustomTime] = useState('12:00');
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (visible) {
      setType(isExtraIncome ? 'dadakan' : 'makan');
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      setCustomTime(`${hh}:${mm}`);
      setShowTimePicker(false);

      const todayStr = DateScheduler.getTodayLocal();
      const matchDay = periodDays.find((d) => d.date === todayStr);
      setSelectedDate(matchDay ? matchDay.date : (periodDays[0]?.date || todayStr));
    }
  }, [visible, periodDays, isExtraIncome]);

  const activeDayObj = periodDays.find((d) => d.date === selectedDate);
  const displayDayLabel = activeDayObj
    ? `${activeDayObj.dayName}, ${activeDayObj.shortDate}`
    : (() => {
      const d = selectedDate ? DateScheduler.parseLocalDate(selectedDate) : new Date();
      return `${DAY_NAMES[d.getDay()]} (${selectedDate})`;
    })();

  const handleSubmit = () => {
    onSubmit({
      type: isExtraIncome ? 'dadakan' : type,
      session,
      name,
      amount: parseFloat(amount),
      selectedDate,
      customTime,
    });
    setName('');
    setAmount('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {isExtraIncome ? 'Tambah Pemasukan Dadakan' : 'Catat Transaksi Cepat'}
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.form}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Timestamp Display & Toggle */}
            <View style={styles.timestampBox}>
              <Text style={styles.timestampText}>🕒 {displayDayLabel} • {customTime} WIB</Text>
              <TouchableOpacity onPress={() => setShowTimePicker((prev) => !prev)}>
                <Text style={styles.changeTimeText}>{showTimePicker ? 'Tutup' : 'Ubah Waktu'}</Text>
              </TouchableOpacity>
            </View>

            {/* Panel Ubah Tanggal & Jam */}
            {showTimePicker && (
              <View style={styles.timePickerCard}>
                {periodDays.length > 0 && (
                  <>
                    <Text style={styles.miniLabel}>Pilih Tanggal di Periode Ini</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                      {periodDays.map((d) => {
                        const active = d.date === selectedDate;
                        return (
                          <TouchableOpacity
                            key={d.date}
                            style={[styles.dateChip, active && styles.dateChipActive]}
                            onPress={() => setSelectedDate(d.date)}
                          >
                            <Text style={[styles.dateChipText, active && styles.dateChipTextActive]}>
                              {d.dayName.slice(0, 3)}, {d.shortDate}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </>
                )}

                <Text style={styles.miniLabel}>Jam Transaksi (HH:MM)</Text>
                <TextInput
                  style={styles.timeInput}
                  value={customTime}
                  onChangeText={setCustomTime}
                  placeholder="14:30"
                  placeholderTextColor={COLORS.textMuted}
                  maxLength={5}
                />
              </View>
            )}

            {/* Type Selector (Hanya tampil jika bukan mode Pemasukan Dadakan) */}
            {!isExtraIncome && (
              <View style={styles.typeGrid}>
                {[
                  { key: 'makan', label: 'Makan' },
                  { key: 'jajan', label: 'Jajan' },
                  { key: 'lain', label: 'Lainnya' },
                ].map((t) => (
                  <TouchableOpacity
                    key={t.key}
                    style={[styles.typeBtn, type === t.key && styles.typeBtnActive]}
                    onPress={() => setType(t.key as any)}
                  >
                    <Text style={[styles.typeBtnText, type === t.key && styles.typeBtnTextActive]}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Session Selector (Makan only) */}
            {!isExtraIncome && type === 'makan' && (
              <View style={styles.sessionGrid}>
                {(['pagi', 'siang', 'malam'] as const).map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[styles.sessionBtn, session === s && styles.sessionBtnActive]}
                    onPress={() => setSession(s)}
                  >
                    <Text style={[styles.sessionBtnText, session === s && styles.sessionBtnTextActive]}>
                      {s === 'pagi' ? 'Sarapan' : s === 'siang' ? 'Makan Siang' : 'Makan Malam'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Inputs */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                {isExtraIncome ? 'Sumber Pemasukan' : `Nama ${type === 'makan' ? 'Makanan' : 'Item'}`}
              </Text>
              <TextInput
                style={styles.input}
                placeholder={isExtraIncome ? 'Contoh: Transfer Orang Tua / Bonus' : 'Contoh: Nasi Ayam Geprek'}
                placeholderTextColor={COLORS.textMuted}
                value={name}
                onChangeText={setName}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Nominal (Rp)</Text>
              <TextInput
                style={styles.input}
                placeholder="15000"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="numeric"
                value={amount}
                onChangeText={setAmount}
              />
            </View>

            <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit}>
              <Text style={styles.submitBtnText}>Simpan Catatan</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: COLORS.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderTopWidth: 2, borderTopColor: COLORS.mint, padding: 20, maxHeight: '88%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.textMain },
  closeBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.canvas, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: COLORS.textMuted, fontSize: 12 },
  form: { gap: 12 },
  timestampBox: { backgroundColor: COLORS.canvas, borderWidth: 1, borderColor: COLORS.borderDark, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  timestampText: { fontSize: 12, color: COLORS.textMain, fontWeight: '500' },
  changeTimeText: { fontSize: 11, color: COLORS.mint, fontWeight: '700' },
  timePickerCard: { backgroundColor: COLORS.canvas, borderWidth: 1, borderColor: COLORS.borderDark, borderRadius: 12, padding: 12, marginBottom: 12 },
  miniLabel: { fontSize: 10, color: COLORS.textMuted, marginBottom: 6 },
  dateChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderDark, marginRight: 6 },
  dateChipActive: { backgroundColor: COLORS.mint, borderColor: COLORS.mint },
  dateChipText: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  dateChipTextActive: { color: '#FFFFFF' },
  timeInput: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderDark, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, color: COLORS.textMain, fontSize: 12, width: 90 },
  typeGrid: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  typeBtn: { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: COLORS.canvas, borderWidth: 1, borderColor: COLORS.borderDark, alignItems: 'center' },
  typeBtnActive: { backgroundColor: COLORS.mint, borderColor: COLORS.mint },
  typeBtnText: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  typeBtnTextActive: { color: '#FFFFFF', fontWeight: '700' },
  sessionGrid: { flexDirection: 'row', gap: 6, marginBottom: 14 },
  sessionBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, backgroundColor: COLORS.canvas, borderWidth: 1, borderColor: COLORS.borderDark, alignItems: 'center' },
  sessionBtnActive: { backgroundColor: COLORS.badgeBg, borderColor: COLORS.mint },
  sessionBtnText: { fontSize: 11, color: COLORS.textMuted },
  sessionBtnTextActive: { color: COLORS.mint, fontWeight: '700' },
  inputGroup: { marginBottom: 12 },
  inputLabel: { fontSize: 11, color: COLORS.textMuted, marginBottom: 6 },
  input: { backgroundColor: COLORS.canvas, borderWidth: 1, borderColor: COLORS.borderDark, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: COLORS.textMain, fontSize: 13 },
  submitBtn: { backgroundColor: COLORS.mint, borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginTop: 8, marginBottom: 8 },
  submitBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});

export default QuickInputModal;