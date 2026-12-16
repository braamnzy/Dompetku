import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TextInput, Platform, KeyboardAvoidingView, ScrollView } from 'react-native';
import { COLORS } from '../../theme/colors';

interface CreateSchemaModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: { title: string; type: 'WEEKLY' | 'MONTHLY' | 'DAILY'; anchorDay?: number }) => void;
}

const CreateSchemaModal = ({ visible, onClose, onSubmit }: CreateSchemaModalProps) => {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'WEEKLY' | 'MONTHLY' | 'DAILY'>('WEEKLY');
  const [anchorDay, setAnchorDay] = useState<number>(2); // Tuesday

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Buat Wadah Skema Baru</Text>
            <TouchableOpacity onPress={onClose}><Text style={styles.closeText}>✕</Text></TouchableOpacity>
          </View>
          <ScrollView style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nama Skema</Text>
              <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="Contoh: Kos Utama" />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Tipe Jangka Waktu</Text>
              <View style={styles.typeGrid}>
                {['WEEKLY', 'MONTHLY', 'DAILY'].map(t => (
                  <TouchableOpacity key={t} style={[styles.typeBtn, type === t && styles.activeTypeBtn]} onPress={() => setType(t as any)}>
                    <Text style={[styles.typeBtnText, type === t && styles.activeTypeBtnText]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            {type === 'WEEKLY' && (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Hari Patokan (Anchor Day)</Text>
                <View style={styles.typeGrid}>
                  {['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].map((day, idx) => (
                    <TouchableOpacity key={day} style={[styles.dayBtn, anchorDay === idx && styles.activeDayBtn]} onPress={() => setAnchorDay(idx)}>
                      <Text style={anchorDay === idx ? styles.activeDayBtnText : styles.dayBtnText}>{day.slice(0, 3)}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}
            <TouchableOpacity style={styles.submitBtn} onPress={() => onSubmit({ title, type, anchorDay: type === 'WEEKLY' ? anchorDay : undefined })}>
              <Text style={styles.submitBtnText}>Simpan & Kunci Skema</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: COLORS.surface, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 20, maxHeight: '90%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  title: { fontSize: 16, fontWeight: '800', color: COLORS.textMain },
  closeText: { color: COLORS.textMuted },
  form: { gap: 16 },
  inputGroup: { marginBottom: 10 },
  label: { fontSize: 11, color: COLORS.textMuted, marginBottom: 6 },
  input: { backgroundColor: COLORS.canvas, borderWidth: 1, borderColor: COLORS.borderDark, borderRadius: 12, padding: 12, color: COLORS.textMain },
  typeGrid: { flexDirection: 'row', gap: 6 },
  typeBtn: { flex: 1, padding: 10, borderRadius: 10, backgroundColor: COLORS.canvas, alignItems: 'center' },
  activeTypeBtn: { backgroundColor: COLORS.mint },
  typeBtnText: { fontSize: 11, color: COLORS.textMuted },
  activeTypeBtnText: { color: COLORS.canvas, fontWeight: '700' },
  dayBtn: { flex: 1, padding: 8, borderRadius: 8, backgroundColor: COLORS.canvas, alignItems: 'center' },
  activeDayBtn: { backgroundColor: COLORS.badgeBg, borderColor: COLORS.mint, borderWidth: 1 },
  dayBtnText: { fontSize: 10, color: COLORS.textMuted },
  activeDayBtnText: { fontSize: 10, color: COLORS.mint, fontWeight: '700' },
  submitBtn: { backgroundColor: COLORS.mint, padding: 16, borderRadius: 16, alignItems: 'center', marginTop: 20 },
  submitBtnText: { color: COLORS.canvas, fontWeight: '800' }
});

export default CreateSchemaModal;
