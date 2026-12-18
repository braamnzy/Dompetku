import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Modal, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform, Alert
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';
import { Repository } from '../db/repository';
import { AppSchema, SchemaType } from '../db/types';
import { FinancialCalculator } from '../services/FinancialCalculator';
import { DateScheduler } from '../services/DateScheduler';
import { BackupService } from '../services/BackupService';

interface SchemaCardSummary {
  schema: AppSchema;
  activeLabel: string;
  blockCount: number;
  totalFunds: number;
  totalExpenses: number;
  finalBalance: number;
}

const DAYS_OF_WEEK = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const SchemaHub = ({ onSelectSchema }: { onSelectSchema: (id: string) => void }) => {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<SchemaCardSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [addModalVisible, setAddModalVisible] = useState(false);

  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<SchemaType>('WEEKLY');
  const [newAnchor, setNewAnchor] = useState(2);
  const [initialIncome, setInitialIncome] = useState('500000');

  const [manageModal, setManageModal] = useState<{
    visible: boolean;
    schema: AppSchema | null;
    nameInput: string;
    anchorInput: number;
    confirmDelete: boolean;
  }>({
    visible: false,
    schema: null,
    nameInput: '',
    anchorInput: 2,
    confirmDelete: false,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const schemas = await Repository.getAllSchemas();
      const summaries: SchemaCardSummary[] = [];
      const todayStr = DateScheduler.getTodayLocal();

      for (const s of schemas) {
        const periods = await Repository.getPeriodsBySchema(s.id);
        // Prioritaskan periode yang mencakup tanggal hari ini, fallback ke periode terakhir
        const active =
          periods.find((p) => p.start_date <= todayStr && todayStr <= p.end_date) ||
          periods[periods.length - 1];

        if (active) {
          const txs = await Repository.getTransactionsByPeriod(active.id);
          const meals = await Repository.getMealLogs(active.id);
          const snacks = await Repository.getSnackLogs(active.id);
          const calc = FinancialCalculator.calculateBlock(active, txs, meals, snacks);
          summaries.push({
            schema: s,
            activeLabel: active.label,
            blockCount: periods.length,
            totalFunds: calc.total_funds,
            totalExpenses: calc.total_expenses,
            finalBalance: calc.final_balance,
          });
        } else {
          summaries.push({
            schema: s,
            activeLabel: 'Belum ada periode',
            blockCount: 0,
            totalFunds: 0,
            totalExpenses: 0,
            finalBalance: 0,
          });
        }
      }
      setItems(summaries);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExportBackup = async () => {
    try {
      await BackupService.exportBackupToJSON();
    } catch (err: any) {
      Alert.alert('Gagal Export', err?.message || 'Terjadi kesalahan saat membuat backup.');
    }
  };

  const handleImportBackup = () => {
    Alert.alert(
      'Restore Data Backup',
      'Data lokal saat ini akan digantikan dengan isi file backup yang dipilih. Lanjutkan?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Pilih File',
          style: 'destructive',
          onPress: async () => {
            try {
              const success = await BackupService.importBackupFromJSON();
              if (success) {
                await loadData();
                Alert.alert('Berhasil', 'Seluruh catatan keuangan berhasil dipulihkan.');
              }
            } catch (err: any) {
              Alert.alert('Gagal Restore', err?.message || 'File backup tidak valid.');
            }
          },
        },
      ]
    );
  };

  const handleCreateSchema = async () => {
    if (!newName.trim()) return;
    const schemaId = `schema_${Date.now()}`;
    const today = DateScheduler.getTodayLocal();

    await Repository.createSchema({
      id: schemaId,
      name: newName.trim(),
      type: newType,
      anchor_day: newType === 'WEEKLY' ? newAnchor : undefined,
      is_primary: items.length === 0,
    });

    const startDate = newType === 'WEEKLY'
      ? DateScheduler.alignToAnchorDay(today, newAnchor)
      : today;

    const endDate = newType === 'WEEKLY'
      ? DateScheduler.addDays(startDate, 6)
      : newType === 'MONTHLY'
        ? DateScheduler.addDays(startDate, 29)
        : startDate;

    const duration = newType === 'WEEKLY' ? 7 : newType === 'MONTHLY' ? 30 : 1;
    await Repository.createPeriod({
      id: `period_${Date.now()}`,
      schema_id: schemaId,
      sequence_index: 1,
      month_key: DateScheduler.formatMonthKey(startDate),
      label: DateScheduler.generatePeriodLabel(startDate, endDate),
      tag: newType === 'WEEKLY' ? 'Rutin 7 Hari' : newType === 'MONTHLY' ? 'Bulanan 30 Hari' : 'Catatan Harian',
      start_date: startDate,
      end_date: endDate,
      duration_days: duration,
      prev_balance: 0,
      main_income: parseFloat(initialIncome) || 0,
      snack_budget_limit: 50000,
    });

    setNewName('');
    setAddModalVisible(false);
    await loadData();
    onSelectSchema(schemaId);
  };

  const handleSaveManageSchema = async () => {
    if (!manageModal.schema || !manageModal.nameInput.trim()) return;
    await Repository.updateSchemaName(manageModal.schema.id, manageModal.nameInput.trim());
    if (manageModal.schema.type === 'WEEKLY') {
      await Repository.updateSchemaAnchorDay(manageModal.schema.id, manageModal.anchorInput);
    }
    setManageModal({ visible: false, schema: null, nameInput: '', anchorInput: 2, confirmDelete: false });
    await loadData();
  };

  const handleDeleteSchema = async () => {
    if (!manageModal.schema) return;
    await Repository.deleteSchema(manageModal.schema.id);
    setManageModal({ visible: false, schema: null, nameInput: '', anchorInput: 2, confirmDelete: false });
    await loadData();
  };

  const openManageModal = (schema: AppSchema) => {
    setManageModal({
      visible: true,
      schema,
      nameInput: schema.name,
      anchorInput: schema.anchor_day ?? 2,
      confirmDelete: false,
    });
  };

  const formatRp = (val: number) => {
    if (val < 0) return `(Rp ${Math.abs(val).toLocaleString('id-ID')})`;
    return `Rp ${val.toLocaleString('id-ID')}`;
  };

  const primaryItem = items[0];
  const secondaryItems = items.slice(1);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}
      >
        {/* Top Bar */}
        <View style={styles.topBar}>
          <View style={styles.localBadge}>
            <View style={styles.dot} />
            <Text style={styles.badgeText}>Tersimpan</Text>
          </View>
          <TouchableOpacity style={styles.syncButton} onPress={loadData}>
            <Text style={styles.syncIcon}>↻</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.header}>
          <Text style={styles.welcomeText}>Selamat Datang,</Text>
          <Text style={styles.headerTitle}>Andyka Zefanya</Text>
        </View>

        {loading ? (
          <ActivityIndicator color={COLORS.mint} size="large" style={{ marginTop: 40 }} />
        ) : (
          <View style={styles.bentoContainer}>
            {/* PRIMARY CARD */}
            {primaryItem && (
              <View style={styles.primaryCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.primaryTag}>
                    <Text style={styles.tagText}>★ ANGGARAN UTAMA</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={styles.typeTag}>
                      <Text style={styles.typeTagText}>
                        {primaryItem.schema.type === 'WEEKLY' ? 'Mingguan' : primaryItem.schema.type === 'MONTHLY' ? 'Bulanan' : 'Harian'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.moreBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      onPress={() => openManageModal(primaryItem.schema)}
                    >
                      <Text style={styles.moreBtnText}>•••</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <Text style={styles.schemaTitle}>{primaryItem.schema.name}</Text>
                <Text style={styles.activePeriodText}>
                  Periode Saat Ini: {primaryItem.activeLabel}
                </Text>
                {primaryItem.schema.type === 'WEEKLY' && (
                  <Text style={styles.anchorHint}>
                    Mulai tiap {DAYS_OF_WEEK[primaryItem.schema.anchor_day ?? 2]}
                  </Text>
                )}

                <View style={styles.statsGrid}>
                  <View style={styles.statBox}>
                    <Text style={styles.statLabel}>Pemasukan</Text>
                    <Text style={styles.statValue}>{formatRp(primaryItem.totalFunds)}</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statLabel}>Pengeluaran</Text>
                    <Text style={styles.statValue}>{formatRp(primaryItem.totalExpenses)}</Text>
                  </View>
                </View>

                <View style={styles.footerDivider} />

                <View style={styles.balanceSection}>
                  <View>
                    <Text style={styles.statLabel}>Sisa Saldo Saat Ini</Text>
                    <Text style={[styles.balanceValue, primaryItem.finalBalance >= 0 && { color: COLORS.mint }]}>
                      {formatRp(primaryItem.finalBalance)}
                    </Text>
                  </View>
                  <View style={styles.blockBadge}>
                    <Text style={styles.blockBadgeText}>{primaryItem.blockCount} Periode</Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.enterButton}
                  onPress={() => onSelectSchema(primaryItem.schema.id)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.enterButtonText}>Buka Catatan</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* DAFTAR ANGGARAN TAMBAHAN */}
            {secondaryItems.map((item) => (
              <View key={item.schema.id} style={styles.dailyStrip}>
                <View style={styles.stripLeft}>
                  <View style={styles.stripIconBox}>
                    <Text style={styles.stripIcon}>≡</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stripTitle} numberOfLines={1}>{item.schema.name}</Text>
                    <Text style={styles.stripSub} numberOfLines={1}>
                      {item.activeLabel} • Sisa {formatRp(item.finalBalance)}
                    </Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <TouchableOpacity
                    style={styles.moreBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    onPress={() => openManageModal(item.schema)}
                  >
                    <Text style={styles.moreBtnText}>•••</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.stripActionBtn}
                    onPress={() => onSelectSchema(item.schema.id)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.stripAction}>Buka ›</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            {/* TOMBOL TAMBAH ANGGARAN BARU */}
            <TouchableOpacity
              style={styles.addCardFull}
              onPress={() => setAddModalVisible(true)}
              activeOpacity={0.8}
            >
              <View style={styles.addIconContainer}>
                <Text style={styles.addIcon}>+</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.addTitle}>Tambah Anggaran Baru</Text>
                <Text style={styles.addSubText}>Atur pencatatan mingguan, bulanan, atau harian</Text>
              </View>
            </TouchableOpacity>

            {/* TOMBOL EXPORT & RESTORE BACKUP */}
            <View style={styles.backupRow}>
              <TouchableOpacity
                style={styles.backupBtn}
                onPress={handleExportBackup}
                activeOpacity={0.8}
              >
                <Text style={styles.backupBtnText}>📤 Export Backup</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.backupBtn}
                onPress={handleImportBackup}
                activeOpacity={0.8}
              >
                <Text style={[styles.backupBtnText, { color: COLORS.mint }]}>
                  📥 Restore Data
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {/* MODAL TAMBAH ANGGARAN */}
      <Modal visible={addModalVisible} transparent animationType="slide" onRequestClose={() => setAddModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.sheetOverlay}
        >
          <View style={[styles.modalSheet, { paddingBottom: 20 + insets.bottom }]}>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.modalTitle}>Buat Anggaran Baru</Text>

              <Text style={styles.inputLabel}>Nama Anggaran</Text>
              <TextInput
                style={styles.input}
                placeholder="Misal: Tabungan Proyek / Kebutuhan Bulanan"
                placeholderTextColor={COLORS.textMuted}
                value={newName}
                onChangeText={setNewName}
              />

              <Text style={styles.inputLabel}>Periode Pencatatan</Text>
              <View style={styles.typeRow}>
                {[
                  { key: 'WEEKLY', label: 'Mingguan' },
                  { key: 'MONTHLY', label: 'Bulanan' },
                  { key: 'DAILY', label: 'Harian' },
                ].map((t) => (
                  <TouchableOpacity
                    key={t.key}
                    style={[styles.typeChip, newType === t.key && styles.typeChipActive]}
                    onPress={() => setNewType(t.key as SchemaType)}
                  >
                    <Text style={[styles.typeChipText, newType === t.key && styles.typeChipTextActive]}>{t.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {newType === 'WEEKLY' && (
                <>
                  <Text style={styles.inputLabel}>Hari Mulai Mingguan (Anchor Day)</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                    {DAYS_OF_WEEK.map((d, idx) => (
                      <TouchableOpacity
                        key={d}
                        style={[styles.dayChip, newAnchor === idx && styles.typeChipActive]}
                        onPress={() => setNewAnchor(idx)}
                      >
                        <Text style={[styles.typeChipText, newAnchor === idx && styles.typeChipTextActive]}>{d}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              )}

              <Text style={styles.inputLabel}>Dana Awal Periode Pertama (Rp)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={initialIncome}
                onChangeText={setInitialIncome}
              />

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setAddModalVisible(false)}>
                  <Text style={styles.cancelBtnText}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleCreateSchema}>
                  <Text style={styles.saveBtnText}>Simpan Anggaran</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL KELOLA SKEMA (UBAH NAMA, ANCHOR DAY & HAPUS) */}
      <Modal
        visible={manageModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setManageModal((prev) => ({ ...prev, visible: false }))}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.dialogBox}>
            {!manageModal.confirmDelete ? (
              <>
                <Text style={styles.dialogTitle}>Kelola Skema</Text>
                <Text style={styles.dialogLabel}>Nama Skema</Text>
                <TextInput
                  style={styles.dialogInput}
                  value={manageModal.nameInput}
                  onChangeText={(text) => setManageModal((prev) => ({ ...prev, nameInput: text }))}
                  placeholder="Contoh: Mingguan Kos"
                  placeholderTextColor={COLORS.textMuted}
                />

                {manageModal.schema?.type === 'WEEKLY' && (
                  <>
                    <Text style={styles.dialogLabel}>Hari Patokan Mingguan (Anchor Day)</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                      {DAYS_OF_WEEK.map((d, idx) => (
                        <TouchableOpacity
                          key={d}
                          style={[styles.dayChip, manageModal.anchorInput === idx && styles.typeChipActive]}
                          onPress={() => setManageModal((prev) => ({ ...prev, anchorInput: idx }))}
                        >
                          <Text style={[styles.typeChipText, manageModal.anchorInput === idx && styles.typeChipTextActive]}>
                            {d}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </>
                )}

                <View style={styles.dialogActions}>
                  <TouchableOpacity
                    style={styles.dialogCancel}
                    onPress={() => setManageModal((prev) => ({ ...prev, visible: false }))}
                  >
                    <Text style={styles.dialogCancelText}>Batal</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.dialogSave} onPress={handleSaveManageSchema}>
                    <Text style={styles.dialogSaveText}>Simpan Perubahan</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.deleteTriggerBtn}
                  onPress={() => setManageModal((prev) => ({ ...prev, confirmDelete: true }))}
                >
                  <Text style={styles.deleteTriggerText}>Hapus Skema Ini</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={[styles.dialogTitle, { color: COLORS.coral }]}>Hapus Skema?</Text>
                <Text style={styles.deleteWarningText}>
                  Seluruh periode, catatan makan, jajan, dan transaksi di dalam skema "{manageModal.schema?.name}" akan dihapus permanen.
                </Text>
                <View style={styles.dialogActions}>
                  <TouchableOpacity
                    style={styles.dialogCancel}
                    onPress={() => setManageModal((prev) => ({ ...prev, confirmDelete: false }))}
                  >
                    <Text style={styles.dialogCancelText}>Batal</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.dialogDangerBtn} onPress={handleDeleteSchema}>
                    <Text style={styles.dialogSaveText}>Ya, Hapus</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.canvas },
  container: { flex: 1, backgroundColor: COLORS.canvas },
  content: { padding: 16, paddingTop: 12 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  localBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderDark, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.mint },
  badgeText: { fontSize: 11, fontWeight: '600', color: COLORS.badgeText },
  syncButton: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderDark, alignItems: 'center', justifyContent: 'center' },
  syncIcon: { fontSize: 16, color: COLORS.mint, fontWeight: '700' },
  header: { marginBottom: 16 },
  welcomeText: { fontSize: 12, color: COLORS.textMuted },
  headerTitle: { fontFamily: 'BonheurRoyale_400Regular', fontSize: 34, color: COLORS.textMain, lineHeight: 42 },
  bentoContainer: { gap: 14 },
  primaryCard: { backgroundColor: COLORS.surface, borderWidth: 2, borderColor: `${COLORS.mint}B3`, borderRadius: 24, padding: 20 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  primaryTag: { backgroundColor: COLORS.mint, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  tagText: { fontSize: 10, fontWeight: '800', color: '#FFFFFF' },
  typeTag: { backgroundColor: COLORS.canvas, borderWidth: 1, borderColor: COLORS.borderDark, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  typeTagText: { fontSize: 11, color: COLORS.textMuted },
  schemaTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textMain },
  activePeriodText: { fontSize: 12, fontWeight: '600', color: COLORS.mint, marginTop: 2 },
  anchorHint: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  statsGrid: { flexDirection: 'row', gap: 10, marginTop: 16 },
  statBox: { flex: 1, backgroundColor: COLORS.canvas, borderWidth: 1, borderColor: COLORS.borderDark, borderRadius: 16, padding: 12 },
  statLabel: { fontSize: 10, color: COLORS.textMuted },
  statValue: { fontSize: 12, fontWeight: '700', color: COLORS.textMain, marginTop: 2 },
  footerDivider: { height: 1, backgroundColor: COLORS.borderDark, marginVertical: 16 },
  balanceSection: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 14 },
  balanceValue: { fontSize: 22, fontWeight: '800', color: COLORS.coral },
  blockBadge: { backgroundColor: COLORS.badgeBg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  blockBadgeText: { fontSize: 11, fontWeight: '600', color: COLORS.badgeText },
  enterButton: { backgroundColor: COLORS.mint, borderRadius: 16, paddingVertical: 13, alignItems: 'center' },
  enterButtonText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  dailyStrip: { width: '100%', padding: 16, borderRadius: 20, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderDark, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  stripLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  stripIconBox: { width: 34, height: 34, borderRadius: 10, backgroundColor: COLORS.badgeBg, alignItems: 'center', justifyContent: 'center' },
  stripIcon: { fontSize: 16, fontWeight: '700', color: COLORS.mint },
  stripTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textMain },
  stripSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  stripActionBtn: { backgroundColor: COLORS.badgeBg, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  stripAction: { fontSize: 12, fontWeight: '700', color: COLORS.mint },
  addCardFull: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: COLORS.surface, borderWidth: 1.5, borderStyle: 'dashed', borderColor: `${COLORS.mint}88`, borderRadius: 20, padding: 16 },
  addIconContainer: { width: 42, height: 42, borderRadius: 12, backgroundColor: COLORS.badgeBg, alignItems: 'center', justifyContent: 'center' },
  addIcon: { fontSize: 22, fontWeight: '700', color: COLORS.mint },
  addTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textMain },
  addSubText: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  backupRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  backupBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backupBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMain,
  },
  sheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: COLORS.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, borderTopWidth: 2, borderTopColor: COLORS.mint, maxHeight: '88%' },
  modalTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textMain, marginBottom: 16 },
  inputLabel: { fontSize: 11, color: COLORS.textMuted, marginBottom: 6 },
  input: { backgroundColor: COLORS.canvas, borderWidth: 1, borderColor: COLORS.borderDark, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: COLORS.textMain, fontSize: 13, marginBottom: 14 },
  typeRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  typeChip: { flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: COLORS.canvas, borderWidth: 1, borderColor: COLORS.borderDark, alignItems: 'center' },
  dayChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: COLORS.canvas, borderWidth: 1, borderColor: COLORS.borderDark, marginRight: 8 },
  typeChipActive: { backgroundColor: COLORS.mint, borderColor: COLORS.mint },
  typeChipText: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  typeChipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 8, marginBottom: 12 },
  cancelBtn: { flex: 1, paddingVertical: 13, borderRadius: 14, backgroundColor: COLORS.canvas, alignItems: 'center' },
  cancelBtnText: { color: COLORS.textMuted, fontWeight: '600', fontSize: 13 },
  saveBtn: { flex: 2, paddingVertical: 13, borderRadius: 14, backgroundColor: COLORS.mint, alignItems: 'center' },
  saveBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  moreBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.borderDark,
  },
  moreBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  dialogBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.borderDark,
  },
  dialogTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textMain,
    marginBottom: 12,
  },
  dialogLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginBottom: 6,
  },
  dialogInput: {
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.borderDark,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.textMain,
    fontSize: 13,
    marginBottom: 14,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
  },
  dialogCancel: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.canvas,
    alignItems: 'center',
  },
  dialogCancelText: {
    color: COLORS.textMuted,
    fontWeight: '600',
    fontSize: 13,
  },
  dialogSave: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.mint,
    alignItems: 'center',
  },
  dialogSaveText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  deleteTriggerBtn: {
    marginTop: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: `${COLORS.coral}40`,
    alignItems: 'center',
  },
  deleteTriggerText: {
    color: COLORS.coral,
    fontWeight: '700',
    fontSize: 12,
  },
  deleteWarningText: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 18,
    marginBottom: 18,
  },
  dialogDangerBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
  },
});

export default SchemaHub;