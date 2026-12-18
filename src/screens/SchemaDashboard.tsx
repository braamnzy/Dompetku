import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Modal, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';
import { Repository } from '../db/repository';
import { AppSchema, SchemaPeriod, PeriodTransaction, MealLog, SnackLog, MealSession } from '../db/types';
import { FinancialCalculator } from '../services/FinancialCalculator';
import { DateScheduler } from '../services/DateScheduler';
import { AppEngine } from '../services/AppEngine';
import QuickInputModal from '../components/modals/QuickInputModal';

interface SchemaDashboardProps {
  schemaId?: string;
  onBack: () => void;
  onOpenInput?: () => void;
}

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTH_FULL = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const formatMonthLabel = (monthKey: string) => {
  const [year, monthStr] = monthKey.split('-');
  const monthIdx = parseInt(monthStr, 10) - 1;
  if (!year || isNaN(monthIdx) || monthIdx < 0 || monthIdx > 11) return monthKey;
  return `${MONTH_FULL[monthIdx]} ${year}`;
};

const SchemaDashboard = ({ schemaId = 'weekly_continuous', onBack }: SchemaDashboardProps) => {
  const insets = useSafeAreaInsets();
  const [schema, setSchema] = useState<AppSchema | null>(null);
  const [periods, setPeriods] = useState<SchemaPeriod[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');

  const [transactions, setTransactions] = useState<PeriodTransaction[]>([]);
  const [mealLogs, setMealLogs] = useState<MealLog[]>([]);
  const [snackLogs, setSnackLogs] = useState<SnackLog[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'summary' | 'meals' | 'snacks'>('summary');
  const [quickModalVisible, setQuickModalVisible] = useState(false);
  const [isDadakanMode, setIsDadakanMode] = useState(false);

  const [incomeModalVisible, setIncomeModalVisible] = useState(false);
  const [incomeInput, setIncomeInput] = useState('');

  const [mealModal, setMealModal] = useState<{
    visible: boolean; dayIndex: number; date: string; session: MealSession; foodName: string; price: string;
  }>({ visible: false, dayIndex: 1, date: '', session: 'PAGI', foodName: '', price: '' });

  const [snackModal, setSnackModal] = useState<{
    visible: boolean; dayIndex: number; date: string; items: string; total: string;
  }>({ visible: false, dayIndex: 1, date: '', items: '', total: '' });

  const [pokokModal, setPokokModal] = useState<{
    visible: boolean; category: string; amount: string;
  }>({ visible: false, category: 'Galon', amount: '' });

  const [periodModalVisible, setPeriodModalVisible] = useState(false);
  const [newPeriodIncome, setNewPeriodIncome] = useState('600000');
  const [customDuration, setCustomDuration] = useState<number | undefined>(undefined);

  const [inspectTx, setInspectTx] = useState<PeriodTransaction | null>(null);

  const [managePeriodModal, setManagePeriodModal] = useState<{
    visible: boolean;
    label: string;
    tag: string;
    startDate: string;
    endDate: string;
    mainIncome: string;
    snackLimit: string;
    confirmDelete: boolean;
  }>({
    visible: false,
    label: '',
    tag: '',
    startDate: '',
    endDate: '',
    mainIncome: '',
    snackLimit: '',
    confirmDelete: false,
  });

  const loadAll = useCallback(async (keepPeriodId?: string) => {
    setLoading(true);
    try {
      const allSchemas = await Repository.getAllSchemas();
      const foundSchema = allSchemas.find((s) => s.id === schemaId) || allSchemas[0];
      if (!foundSchema) return;
      setSchema(foundSchema);

      const rawPeriods = await Repository.getPeriodsBySchema(foundSchema.id);

      const allTxs: PeriodTransaction[] = [];
      const allMeals: MealLog[] = [];
      const allSnacks: SnackLog[] = [];
      for (const p of rawPeriods) {
        allTxs.push(...(await Repository.getTransactionsByPeriod(p.id)));
        allMeals.push(...(await Repository.getMealLogs(p.id)));
        allSnacks.push(...(await Repository.getSnackLogs(p.id)));
      }

      const syncedPeriods = AppEngine.recalculateChain(rawPeriods, allTxs, allMeals, allSnacks);
      setPeriods(syncedPeriods);

      const todayStr = DateScheduler.getTodayLocal();
      const currentPeriod = syncedPeriods.find(
        (p) => p.start_date <= todayStr && todayStr <= p.end_date
      );

      const targetId =
        keepPeriodId && syncedPeriods.some((p) => p.id === keepPeriodId)
          ? keepPeriodId
          : currentPeriod?.id || syncedPeriods[syncedPeriods.length - 1]?.id || '';

      setSelectedPeriodId(targetId);

      if (targetId) {
        setTransactions(allTxs.filter((t) => t.period_id === targetId));
        setMealLogs(allMeals.filter((m) => m.period_id === targetId));
        setSnackLogs(allSnacks.filter((s) => s.period_id === targetId));
      }
    } finally {
      setLoading(false);
    }
  }, [schemaId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSelectPeriod = async (periodId: string) => {
    setSelectedPeriodId(periodId);
    const [txs, meals, snacks] = await Promise.all([
      Repository.getTransactionsByPeriod(periodId),
      Repository.getMealLogs(periodId),
      Repository.getSnackLogs(periodId),
    ]);
    setTransactions(txs);
    setMealLogs(meals);
    setSnackLogs(snacks);
  };

  const activePeriod = periods.find((p) => p.id === selectedPeriodId) || periods[periods.length - 1];

  const summary = activePeriod
    ? FinancialCalculator.calculateBlock(activePeriod, transactions, mealLogs, snackLogs)
    : {
      total_funds: 0, total_meal: 0, total_snack: 0, total_pokok: 0,
      total_tambahan: 0, total_expenses: 0, final_balance: 0, snack_overbudget: 0,
    };

  const periodDays = React.useMemo(() => {
    if (!activePeriod) return [];
    const list: { dayIndex: number; date: string; dayName: string; shortDate: string }[] = [];
    for (let i = 0; i < activePeriod.duration_days; i++) {
      const dateStr = DateScheduler.addDays(activePeriod.start_date, i);
      const d = DateScheduler.parseLocalDate(dateStr);
      list.push({
        dayIndex: i + 1,
        date: dateStr,
        dayName: DAY_NAMES[d.getDay()],
        shortDate: `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`,
      });
    }
    return list;
  }, [activePeriod]);

  const handleQuickSubmit = async (data: {
    type: 'makan' | 'jajan' | 'lain' | 'dadakan';
    session: 'pagi' | 'siang' | 'malam';
    name: string;
    amount: number;
    selectedDate: string;
    customTime: string;
  }) => {
    if (!activePeriod || !data.amount || isNaN(data.amount)) return;
    const targetDate = data.selectedDate || periodDays[0]?.date || activePeriod.start_date;
    const targetDayObj = periodDays.find((d) => d.date === targetDate);
    const dayIdx = targetDayObj?.dayIndex ?? 1;
    const localTimestamp = `${targetDate}T${data.customTime || '12:00'}:00`;
    const now = new Date().toISOString();

    if (data.type === 'makan') {
      await Repository.upsertMealLog({
        id: `meal_${Date.now()}`,
        period_id: activePeriod.id,
        day_index: dayIdx,
        date: targetDate,
        session: data.session.toUpperCase() as MealSession,
        food_name: data.name || 'Makan',
        price: data.amount,
        updated_at: now,
        is_synced: false,
      });
    } else if (data.type === 'jajan') {
      await Repository.upsertSnackLog({
        id: `snack_${Date.now()}`,
        period_id: activePeriod.id,
        day_index: dayIdx,
        date: targetDate,
        items_description: data.name || 'Jajan',
        total_price: data.amount,
        updated_at: now,
        is_synced: false,
      });
    } else {
      await Repository.addTransaction({
        id: `tx_${Date.now()}`,
        period_id: activePeriod.id,
        section: data.type === 'dadakan' ? 'EXTRA_INCOME' : 'TAMBAHAN',
        category: data.type === 'dadakan' ? 'Dadakan' : 'Lainnya',
        title: data.name || (data.type === 'dadakan' ? 'Pemasukan Dadakan' : 'Pengeluaran Lain'),
        amount: data.amount,
        transaction_at: localTimestamp,
        created_at: now,
        updated_at: now,
        is_synced: false,
      });
    }

    await loadAll(activePeriod.id);
  };

  const handleSavePokok = async () => {
    if (!activePeriod) return;
    const val = parseFloat(pokokModal.amount) || 0;
    await Repository.upsertPokokItem(
      activePeriod.id,
      pokokModal.category,
      val,
      new Date().toISOString()
    );
    setPokokModal((prev) => ({ ...prev, visible: false }));
    await loadAll(activePeriod.id);
  };

  const handleSaveMainIncome = async () => {
    if (!activePeriod) return;
    const val = parseFloat(incomeInput) || 0;
    await Repository.updatePeriodMainIncome(activePeriod.id, val);
    setIncomeModalVisible(false);
    await loadAll(activePeriod.id);
  };

  const handleSaveMeal = async () => {
    if (!activePeriod) return;
    await Repository.upsertMealLog({
      id: `meal_${Date.now()}`,
      period_id: activePeriod.id,
      day_index: mealModal.dayIndex,
      date: mealModal.date,
      session: mealModal.session,
      food_name: mealModal.foodName || 'Makan',
      price: parseFloat(mealModal.price) || 0,
      updated_at: new Date().toISOString(),
      is_synced: false,
    });
    setMealModal((prev) => ({ ...prev, visible: false }));
    await loadAll(activePeriod.id);
  };

  const handleSaveSnack = async () => {
    if (!activePeriod) return;
    await Repository.replaceSnackLog(
      activePeriod.id,
      snackModal.dayIndex,
      snackModal.date,
      snackModal.items,
      parseFloat(snackModal.total) || 0
    );
    setSnackModal((prev) => ({ ...prev, visible: false }));
    await loadAll(activePeriod.id);
  };

  const handleCreateNextPeriod = async (mode: 'NORMAL_7' | 'SHORT_CUSTOM' | 'BRIDGE' | 'EXTENDED') => {
    if (!schema) return;
    const anchor = schema.anchor_day ?? 2;
    const newId = `period_${Date.now()}`;

    if (periods.length === 0) {
      const today = DateScheduler.getTodayLocal();
      const startDate = schema.type === 'WEEKLY'
        ? DateScheduler.alignToAnchorDay(today, anchor)
        : today;
      const duration = mode === 'SHORT_CUSTOM' ? (customDuration || 3) : schema.type === 'WEEKLY' ? 7 : schema.type === 'MONTHLY' ? 30 : 1;
      const endDate = DateScheduler.addDays(startDate, duration - 1);

      await Repository.createPeriod({
        id: newId,
        schema_id: schema.id,
        sequence_index: 1,
        month_key: DateScheduler.formatMonthKey(startDate),
        label: DateScheduler.generatePeriodLabel(startDate, endDate),
        tag: `Rutin ${duration} Hari`,
        start_date: startDate,
        end_date: endDate,
        duration_days: duration,
        prev_balance: 0,
        main_income: parseFloat(newPeriodIncome) || 0,
        snack_budget_limit: 50000,
      });

      setPeriodModalVisible(false);
      await loadAll(newId);
      return;
    }

    const lastPeriod = periods[periods.length - 1];
    const nextStart = DateScheduler.addDays(lastPeriod.end_date, 1);
    const startDow = DateScheduler.getDayOfWeek(nextStart);

    const option = startDow === anchor
      ? { type: mode === 'SHORT_CUSTOM' ? 'SHORT_CUSTOM' as const : 'NORMAL_7' as const, customDays: customDuration || 3 }
      : { type: mode === 'BRIDGE' ? 'BRIDGE' as const : 'EXTENDED' as const };

    const dates = DateScheduler.calculateNextPeriodDates(lastPeriod.end_date, anchor, option);

    await Repository.createPeriod({
      id: newId,
      schema_id: schema.id,
      sequence_index: lastPeriod.sequence_index + 1,
      month_key: DateScheduler.formatMonthKey(dates.startDate),
      label: DateScheduler.generatePeriodLabel(dates.startDate, dates.endDate),
      tag: dates.tag,
      start_date: dates.startDate,
      end_date: dates.endDate,
      duration_days: dates.duration,
      prev_balance: summary.final_balance,
      main_income: parseFloat(newPeriodIncome) || 0,
      snack_budget_limit: lastPeriod.snack_budget_limit,
    });

    setPeriodModalVisible(false);
    await loadAll(newId);
  };

  const openManagePeriodModal = () => {
    if (!activePeriod) return;
    setManagePeriodModal({
      visible: true,
      label: activePeriod.label,
      tag: activePeriod.tag ?? '',
      startDate: activePeriod.start_date,
      endDate: activePeriod.end_date,
      mainIncome: String(activePeriod.main_income ?? 0),
      snackLimit: String(activePeriod.snack_budget_limit ?? 50000),
      confirmDelete: false,
    });
  };

  const handleSaveManagePeriod = async () => {
    if (!activePeriod || !managePeriodModal.label.trim()) return;

    const start = DateScheduler.parseLocalDate(managePeriodModal.startDate);
    const end = DateScheduler.parseLocalDate(managePeriodModal.endDate);
    const isValidDates =
      /^\d{4}-\d{2}-\d{2}$/.test(managePeriodModal.startDate) &&
      /^\d{4}-\d{2}-\d{2}$/.test(managePeriodModal.endDate) &&
      end >= start;

    const durationDays = isValidDates
      ? Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1
      : activePeriod.duration_days;

    await Repository.updatePeriod(activePeriod.id, {
      label: managePeriodModal.label.trim(),
      tag: managePeriodModal.tag.trim(),
      start_date: isValidDates ? managePeriodModal.startDate : activePeriod.start_date,
      end_date: isValidDates ? managePeriodModal.endDate : activePeriod.end_date,
      duration_days: durationDays,
      month_key: isValidDates
        ? DateScheduler.formatMonthKey(managePeriodModal.startDate)
        : activePeriod.month_key,
      main_income: parseFloat(managePeriodModal.mainIncome) || 0,
      snack_budget_limit: parseFloat(managePeriodModal.snackLimit) || 50000,
    });
    setManagePeriodModal((prev) => ({ ...prev, visible: false, confirmDelete: false }));
    await loadAll(activePeriod.id);
  };

  const handleDeletePeriod = async () => {
    if (!activePeriod) return;
    await Repository.deletePeriod(activePeriod.id);
    setManagePeriodModal((prev) => ({ ...prev, visible: false, confirmDelete: false }));
    await loadAll();
  };

  const handleDeleteTx = async (id: string) => {
    await Repository.deleteTransaction(id);
    setInspectTx(null);
    if (activePeriod) await loadAll(activePeriod.id);
  };

  const formatRp = (val: number) => {
    if (val < 0) return `(Rp ${Math.abs(val).toLocaleString('id-ID')})`;
    return `Rp ${val.toLocaleString('id-ID')}`;
  };

  if (loading && !activePeriod) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]} edges={['top', 'bottom', 'left', 'right']}>
        <ActivityIndicator color={COLORS.mint} size="large" />
      </SafeAreaView>
    );
  }

  const monthKeys = Array.from(new Set(periods.map((p) => p.month_key)));
  const visiblePeriods = selectedMonth === 'ALL' ? periods : periods.filter((p) => p.month_key === selectedMonth);
  const extraIncomes = transactions.filter((t) => t.section === 'EXTRA_INCOME');
  const otherExpenses = transactions.filter((t) => t.section === 'TAMBAHAN');

  const anchor = schema?.anchor_day ?? 2;
  const nextStartDay = activePeriod
    ? DateScheduler.getDayOfWeek(DateScheduler.addDays(activePeriod.end_date, 1))
    : anchor;
  const isNextOnAnchor = nextStartDay === anchor;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Text style={styles.backIcon}>‹</Text>
            <Text style={styles.backText}>Kembali</Text>
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>{activePeriod?.label ?? '-'}</Text>
          </View>
          <View style={styles.headerRight}>
            <View style={styles.lockBadge}>
              <Text style={styles.lockText}>{activePeriod?.duration_days ?? 0} Hr</Text>
            </View>
            {activePeriod && (
              <TouchableOpacity
                style={styles.moreBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={openManagePeriodModal}
              >
                <Text style={styles.moreBtnText}>•••</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Month Filter Bar */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterBar}>
          <TouchableOpacity
            style={[styles.filterPill, selectedMonth === 'ALL' && styles.activeFilterPill]}
            onPress={() => setSelectedMonth('ALL')}
          >
            <Text style={[styles.filterText, selectedMonth === 'ALL' && styles.activeFilterText]}>Semua</Text>
          </TouchableOpacity>
          {monthKeys.map((mk) => (
            <TouchableOpacity
              key={mk}
              style={[styles.filterPill, selectedMonth === mk && styles.activeFilterPill]}
              onPress={() => setSelectedMonth(mk)}
            >
              <Text style={[styles.filterText, selectedMonth === mk && styles.activeFilterText]}>
                {formatMonthLabel(mk)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Period Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.periodBar}>
          {visiblePeriods.map((p) => {
            const isSelected = p.id === activePeriod?.id;
            return (
              <TouchableOpacity
                key={p.id}
                style={[styles.periodPill, isSelected && styles.activePeriodPill]}
                onPress={() => handleSelectPeriod(p.id)}
              >
                <Text style={[styles.periodText, isSelected && styles.activePeriodText]}>
                  {p.label}
                </Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            style={styles.addPeriodButton}
            onPress={() => {
              setNewPeriodIncome(String(activePeriod?.main_income ?? 600000));
              setPeriodModalVisible(true);
            }}
          >
            <Text style={styles.addPeriodText}>+ Periode</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Summary Card */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Pemasukan</Text>
            <Text style={styles.summaryValue}>{formatRp(summary.total_funds)}</Text>
          </View>
          <View style={[styles.summaryItem, styles.summaryBorder]}>
            <Text style={styles.summaryLabel}>Pengeluaran</Text>
            <Text style={styles.summaryValue}>{formatRp(summary.total_expenses)}</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Sisa Saldo</Text>
            <Text style={[styles.summaryValue, summary.final_balance < 0 ? styles.coralText : { color: COLORS.mint }]}>
              {formatRp(summary.final_balance)}
            </Text>
          </View>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabContainer}>
        {[
          { key: 'summary', label: 'RINGKASAN' },
          { key: 'meals', label: 'JADWAL MAKAN' },
          { key: 'snacks', label: 'DAFTAR JAJAN' },
        ].map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tab, activeTab === t.key && styles.activeTab]}
            onPress={() => setActiveTab(t.key as any)}
          >
            <Text style={[styles.tabText, activeTab === t.key && styles.activeTabText]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Tab Content */}
      <ScrollView
        style={styles.tabContent}
        contentContainerStyle={[styles.tabContentInner, { paddingBottom: 100 + insets.bottom }]}
      >
        {activeTab === 'summary' && (
          <View style={styles.panel}>
            {/* 1. Pemasukan Card */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>1. PEMASUKAN & SALDO AWAL</Text>
                <Text style={styles.sectionTotal}>{formatRp(summary.total_funds)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.rowLabel}>Sisa Periode Sebelumnya</Text>
                <Text style={[styles.rowValueBadge, (activePeriod?.prev_balance ?? 0) < 0 && { color: COLORS.coral }]}>
                  {formatRp(activePeriod?.prev_balance ?? 0)}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.row}
                activeOpacity={0.7}
                onPress={() => {
                  setIncomeInput(String(activePeriod?.main_income ?? 0));
                  setIncomeModalVisible(true);
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowMainText}>Pemasukan Utama</Text>
                  <Text style={styles.rowSubText}>Ketuk untuk ubah anggaran rutin</Text>
                </View>
                <View style={styles.rowRight}>
                  <Text style={styles.rowValueMint}>{formatRp(activePeriod?.main_income ?? 0)}</Text>
                  <Text style={styles.editIcon}>✎</Text>
                </View>
              </TouchableOpacity>
              <View style={styles.subSection}>
                <View style={styles.subHeader}>
                  <Text style={styles.subTitle}>Pemasukan Lain</Text>
                  <TouchableOpacity
                    style={styles.addSmallBtn}
                    onPress={() => {
                      setIsDadakanMode(true);
                      setQuickModalVisible(true);
                    }}
                  >
                    <Text style={styles.addSmallBtnText}>+ Tambah Pemasukan</Text>
                  </TouchableOpacity>
                </View>
                {extraIncomes.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>Belum ada pemasukan lainnya</Text>
                  </View>
                ) : (
                  extraIncomes.map((tx) => (
                    <TouchableOpacity key={tx.id} style={styles.row} onPress={() => setInspectTx(tx)}>
                      <Text style={styles.rowMainText}>{tx.title}</Text>
                      <Text style={styles.rowValueMint}>+ {formatRp(tx.amount)}</Text>
                    </TouchableOpacity>
                  ))
                )}
              </View>
            </View>

            {/* 2. Pengeluaran Pokok Card (6 Pos Wajib) */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>2. PENGELUARAN POKOK</Text>
                <Text style={styles.sectionTotalMuted}>
                  {formatRp(summary.total_meal + summary.total_snack + summary.total_pokok)}
                </Text>
              </View>

              {/* Makan */}
              <TouchableOpacity style={styles.row} onPress={() => setActiveTab('meals')}>
                <View style={styles.rowLeft}>
                  <Text style={styles.rowMainText}>Makan</Text>
                  <View style={styles.autoBadge}>
                    <Text style={styles.autoBadgeText}>Otomatis</Text>
                  </View>
                </View>
                <View style={styles.rowRight}>
                  <Text style={styles.rowValueMain}>{formatRp(summary.total_meal)}</Text>
                  <Text style={styles.chevron}>›</Text>
                </View>
              </TouchableOpacity>

              {/* Jajan */}
              <TouchableOpacity style={styles.row} onPress={() => setActiveTab('snacks')}>
                <View>
                  <View style={styles.rowLeft}>
                    <Text style={styles.rowMainText}>Jajan</Text>
                    <View style={styles.autoBadge}>
                      <Text style={styles.autoBadgeText}>Otomatis</Text>
                    </View>
                  </View>
                  {summary.snack_overbudget > 0 ? (
                    <Text style={styles.rowSubTextRed}>
                      Anggaran {formatRp(activePeriod?.snack_budget_limit ?? 50000)} • Over {formatRp(summary.snack_overbudget)}
                    </Text>
                  ) : (
                    <Text style={styles.rowSubText}>
                      Anggaran {formatRp(activePeriod?.snack_budget_limit ?? 50000)}
                    </Text>
                  )}
                </View>
                <View style={styles.rowRight}>
                  <Text style={styles.rowValueMain}>{formatRp(summary.total_snack)}</Text>
                  <Text style={styles.chevron}>›</Text>
                </View>
              </TouchableOpacity>

              {/* 4 Pos Rutin Tetap: Galon, Internet, Bensin, Listrik */}
              {(['Galon', 'Internet', 'Bensin', 'Listrik'] as const).map((cat) => {
                const found = transactions.find((t) => t.section === 'POKOK' && t.category === cat);
                const val = found?.amount ?? 0;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={styles.row}
                    onPress={() => setPokokModal({ visible: true, category: cat, amount: val > 0 ? String(val) : '' })}
                  >
                    <Text style={styles.rowMainText}>{cat}</Text>
                    <View style={styles.rowRight}>
                      <Text style={val > 0 ? styles.rowValueMain : styles.rowLabel}>{formatRp(val)}</Text>
                      <Text style={styles.editIcon}>✎</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 3. Pengeluaran Tambahan Card */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>3. PENGELUARAN TAMBAHAN</Text>
                <Text style={styles.sectionTotalMuted}>
                  {formatRp(summary.total_tambahan)}
                </Text>
              </View>
              {otherExpenses.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>Belum ada pengeluaran lain</Text>
                </View>
              ) : (
                otherExpenses.map((tx) => (
                  <TouchableOpacity key={tx.id} style={styles.row} onPress={() => setInspectTx(tx)}>
                    <Text style={styles.rowMainText}>{tx.title}</Text>
                    <Text style={styles.rowValueMain}>{formatRp(tx.amount)}</Text>
                  </TouchableOpacity>
                ))
              )}
              <TouchableOpacity
                style={styles.addBtn}
                onPress={() => {
                  setIsDadakanMode(false);
                  setQuickModalVisible(true);
                }}
              >
                <Text style={styles.addBtnText}>+ Tambah Pengeluaran Lain</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {activeTab === 'meals' && (
          <View style={styles.panel}>
            <View style={styles.infoCard}>
              <View>
                <Text style={styles.infoLabel}>Total Jadwal Makan ({activePeriod?.duration_days ?? 0} Hari)</Text>
                <Text style={styles.infoValue}>{formatRp(summary.total_meal)}</Text>
              </View>
              <View style={styles.autoBadgeLarge}>
                <Text style={styles.autoBadgeTextLarge}>Ketuk sesi untuk edit</Text>
              </View>
            </View>

            {periodDays.map((d) => {
              const pagiLog = mealLogs.find((m) => m.date === d.date && m.session === 'PAGI');
              const siangLog = mealLogs.find((m) => m.date === d.date && m.session === 'SIANG');
              const malamLog = mealLogs.find((m) => m.date === d.date && m.session === 'MALAM');
              const subtotal = (pagiLog?.price ?? 0) + (siangLog?.price ?? 0) + (malamLog?.price ?? 0);

              const openMealEdit = (session: MealSession, existing?: MealLog) => {
                setMealModal({
                  visible: true,
                  dayIndex: d.dayIndex,
                  date: d.date,
                  session,
                  foodName: existing?.food_name ?? '',
                  price: existing ? String(existing.price) : '',
                });
              };

              return (
                <View key={d.date} style={styles.dayCard}>
                  <View style={styles.dayHeader}>
                    <Text style={styles.dayTitle}>{d.dayName}, {d.shortDate}</Text>
                    <Text style={styles.daySubtotal}>{formatRp(subtotal)}</Text>
                  </View>
                  <View style={styles.sessionRow}>
                    <TouchableOpacity style={styles.sessionItem} onPress={() => openMealEdit('PAGI', pagiLog)}>
                      <Text style={styles.sessionLabel}>PAGI</Text>
                      <Text style={pagiLog && pagiLog.price > 0 ? styles.sessionPriceActive : styles.sessionPriceEmpty}>
                        {pagiLog && pagiLog.price > 0 ? `Rp ${pagiLog.price.toLocaleString('id-ID')}` : '+ Isi'}
                      </Text>
                      {pagiLog?.food_name ? <Text style={styles.foodMini} numberOfLines={1}>{pagiLog.food_name}</Text> : null}
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.sessionItem} onPress={() => openMealEdit('SIANG', siangLog)}>
                      <Text style={styles.sessionLabel}>SIANG</Text>
                      <Text style={siangLog && siangLog.price > 0 ? styles.sessionPriceActive : styles.sessionPriceEmpty}>
                        {siangLog && siangLog.price > 0 ? `Rp ${siangLog.price.toLocaleString('id-ID')}` : '+ Isi'}
                      </Text>
                      {siangLog?.food_name ? <Text style={styles.foodMini} numberOfLines={1}>{siangLog.food_name}</Text> : null}
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.sessionItem} onPress={() => openMealEdit('MALAM', malamLog)}>
                      <Text style={styles.sessionLabel}>MALAM</Text>
                      <Text style={malamLog && malamLog.price > 0 ? styles.sessionPriceActive : styles.sessionPriceEmpty}>
                        {malamLog && malamLog.price > 0 ? `Rp ${malamLog.price.toLocaleString('id-ID')}` : '+ Isi'}
                      </Text>
                      {malamLog?.food_name ? <Text style={styles.foodMini} numberOfLines={1}>{malamLog.food_name}</Text> : null}
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {activeTab === 'snacks' && (
          <View style={styles.panel}>
            <View style={styles.infoCard}>
              <View>
                <Text style={styles.infoLabel}>Total Daftar Jajan ({activePeriod?.duration_days ?? 0} Hari)</Text>
                <Text style={styles.infoValue}>{formatRp(summary.total_snack)}</Text>
              </View>
              <View style={styles.autoBadgeLarge}>
                <Text style={styles.autoBadgeTextLarge}>Ketuk hari untuk edit</Text>
              </View>
            </View>

            {periodDays.map((d) => {
              const sLog = snackLogs.find((s) => s.date === d.date);
              return (
                <TouchableOpacity
                  key={d.date}
                  style={styles.snackCard}
                  onPress={() =>
                    setSnackModal({
                      visible: true,
                      dayIndex: d.dayIndex,
                      date: d.date,
                      items: sLog?.items_description ?? '',
                      total: sLog ? String(sLog.total_price) : '',
                    })
                  }
                >
                  <View style={styles.snackHeader}>
                    <Text style={styles.dayTitle}>{d.dayName}, {d.shortDate}</Text>
                    <Text style={styles.daySubtotal}>
                      {sLog && sLog.total_price > 0 ? formatRp(sLog.total_price) : 'Rp 0'}
                    </Text>
                  </View>
                  <Text style={styles.snackItems} numberOfLines={1}>
                    {sLog?.items_description || 'Belum ada catatan'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity
        style={[styles.fab, { bottom: 20 + insets.bottom }]}
        onPress={() => {
          setIsDadakanMode(false);
          setQuickModalVisible(true);
        }}
      >
        <Text style={styles.fabIcon}>+</Text>
      </TouchableOpacity>

      <QuickInputModal
        visible={quickModalVisible}
        onClose={() => setQuickModalVisible(false)}
        periodDays={periodDays}
        isExtraIncome={isDadakanMode}
        onSubmit={handleQuickSubmit}
      />

      {/* MODAL EDIT PEMASUKAN UTAMA */}
      <Modal visible={incomeModalVisible} transparent animationType="fade" onRequestClose={() => setIncomeModalVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.dialogBox}>
            <Text style={styles.dialogTitle}>Ubah Pemasukan Utama</Text>
            <TextInput
              style={styles.dialogInput}
              keyboardType="numeric"
              value={incomeInput}
              onChangeText={setIncomeInput}
              placeholder="600000"
              placeholderTextColor={COLORS.textMuted}
            />
            <View style={styles.dialogActions}>
              <TouchableOpacity style={styles.dialogCancel} onPress={() => setIncomeModalVisible(false)}>
                <Text style={styles.dialogCancelText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.dialogSave} onPress={handleSaveMainIncome}>
                <Text style={styles.dialogSaveText}>Simpan</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL EDIT POS POKOK (GALON / INTERNET / BENSIN / LISTRIK) */}
      <Modal visible={pokokModal.visible} transparent animationType="fade" onRequestClose={() => setPokokModal((p) => ({ ...p, visible: false }))}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.dialogBox}>
            <Text style={styles.dialogTitle}>Biaya {pokokModal.category}</Text>
            <TextInput
              style={styles.dialogInput}
              keyboardType="numeric"
              value={pokokModal.amount}
              onChangeText={(v) => setPokokModal((p) => ({ ...p, amount: v }))}
              placeholder="0"
              placeholderTextColor={COLORS.textMuted}
            />
            <View style={styles.dialogActions}>
              <TouchableOpacity style={styles.dialogCancel} onPress={() => setPokokModal((p) => ({ ...p, visible: false }))}>
                <Text style={styles.dialogCancelText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.dialogSave} onPress={handleSavePokok}>
                <Text style={styles.dialogSaveText}>Simpan</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL EDIT MAKAN */}
      <Modal visible={mealModal.visible} transparent animationType="fade" onRequestClose={() => setMealModal((p) => ({ ...p, visible: false }))}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.dialogBox}>
            <Text style={styles.dialogTitle}>Makan {mealModal.session} ({mealModal.date})</Text>
            <TextInput
              style={styles.dialogInput}
              value={mealModal.foodName}
              onChangeText={(v) => setMealModal((p) => ({ ...p, foodName: v }))}
              placeholder="Menu makanan (misal: Nasi Padang)"
              placeholderTextColor={COLORS.textMuted}
            />
            <TextInput
              style={styles.dialogInput}
              keyboardType="numeric"
              value={mealModal.price}
              onChangeText={(v) => setMealModal((p) => ({ ...p, price: v }))}
              placeholder="Harga (Rp)"
              placeholderTextColor={COLORS.textMuted}
            />
            <View style={styles.dialogActions}>
              <TouchableOpacity style={styles.dialogCancel} onPress={() => setMealModal((p) => ({ ...p, visible: false }))}>
                <Text style={styles.dialogCancelText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.dialogSave} onPress={handleSaveMeal}>
                <Text style={styles.dialogSaveText}>Simpan</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL EDIT JAJAN */}
      <Modal visible={snackModal.visible} transparent animationType="fade" onRequestClose={() => setSnackModal((p) => ({ ...p, visible: false }))}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.dialogBox}>
            <Text style={styles.dialogTitle}>Daftar Jajan ({snackModal.date})</Text>
            <TextInput
              style={styles.dialogInput}
              value={snackModal.items}
              onChangeText={(v) => setSnackModal((p) => ({ ...p, items: v }))}
              placeholder="Item jajan (misal: Es Teh, Batagor)"
              placeholderTextColor={COLORS.textMuted}
            />
            <TextInput
              style={styles.dialogInput}
              keyboardType="numeric"
              value={snackModal.total}
              onChangeText={(v) => setSnackModal((p) => ({ ...p, total: v }))}
              placeholder="Total Harga (Rp)"
              placeholderTextColor={COLORS.textMuted}
            />
            <View style={styles.dialogActions}>
              <TouchableOpacity style={styles.dialogCancel} onPress={() => setSnackModal((p) => ({ ...p, visible: false }))}>
                <Text style={styles.dialogCancelText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.dialogSave} onPress={handleSaveSnack}>
                <Text style={styles.dialogSaveText}>Simpan</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL TAMBAH PERIODE */}
      <Modal visible={periodModalVisible} transparent animationType="slide" onRequestClose={() => setPeriodModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[styles.modalOverlay, { justifyContent: 'flex-end', padding: 0 }]}
        >
          <View style={[styles.sheetBox, { paddingBottom: 20 + insets.bottom }]}>
            <Text style={styles.dialogTitle}>Mulai Periode Baru</Text>
            <Text style={styles.rowSubText}>
              {periods.length === 0
                ? `Periode perdana akan diselaraskan ke hari mulai rutin (${DAY_NAMES[anchor]}).`
                : `Sisa saldo ${formatRp(summary.final_balance)} akan otomatis ditambahkan ke periode ini.`}
            </Text>

            <Text style={[styles.summaryLabel, { marginTop: 12, marginBottom: 6 }]}>Dana Rutin Periode Baru (Rp)</Text>
            <TextInput
              style={styles.dialogInput}
              keyboardType="numeric"
              value={newPeriodIncome}
              onChangeText={setNewPeriodIncome}
            />

            {isNextOnAnchor ? (
              <>
                <TouchableOpacity style={styles.optionBtn} onPress={() => handleCreateNextPeriod('NORMAL_7')}>
                  <Text style={styles.optionTitle}>Siklus Normal (7 Hari)</Text>
                  <Text style={styles.rowSubText}>Durasi 1 minggu penuh sesuai jadwal rutin.</Text>
                </TouchableOpacity>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {[3, 4, 5].map((days) => (
                    <TouchableOpacity
                      key={days}
                      style={[styles.optionBtn, { flex: 1, alignItems: 'center' }]}
                      onPress={() => {
                        setCustomDuration(days);
                        handleCreateNextPeriod('SHORT_CUSTOM');
                      }}
                    >
                      <Text style={styles.optionTitle}>Kustom {days} Hr</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            ) : (
              <>
                <TouchableOpacity style={styles.optionBtn} onPress={() => handleCreateNextPeriod('BRIDGE')}>
                  <Text style={styles.optionTitle}>Sesuaikan Jadwal (Masa Transisi)</Text>
                  <Text style={styles.rowSubText}>Menutup selisih hari agar jadwal kembali mulai di hari rutin.</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.optionBtn} onPress={() => handleCreateNextPeriod('EXTENDED')}>
                  <Text style={styles.optionTitle}>Gabungkan ke Minggu Berikutnya</Text>
                  <Text style={styles.rowSubText}>Menggabungkan sisa hari ini dengan 7 hari minggu berikutnya.</Text>
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity style={[styles.dialogCancel, { marginTop: 8 }]} onPress={() => setPeriodModalVisible(false)}>
              <Text style={styles.dialogCancelText}>Batal</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL INSPECT & HAPUS TRANSAKSI */}
      <Modal visible={!!inspectTx} transparent animationType="fade" onRequestClose={() => setInspectTx(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.dialogBox}>
            <Text style={styles.dialogTitle}>{inspectTx?.title}</Text>
            <Text style={[styles.infoValue, { marginBottom: 8 }]}>{formatRp(inspectTx?.amount ?? 0)}</Text>
            <Text style={styles.rowSubText}>
              Dicatat pada: {inspectTx ? new Date(inspectTx.transaction_at).toLocaleString('id-ID') : '-'}
            </Text>
            <View style={[styles.dialogActions, { marginTop: 18 }]}>
              <TouchableOpacity
                style={[styles.dialogCancel, { borderWidth: 1, borderColor: COLORS.coral }]}
                onPress={() => inspectTx && handleDeleteTx(inspectTx.id)}
              >
                <Text style={{ color: COLORS.coral, fontWeight: '700', fontSize: 13 }}>Hapus</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.dialogSave} onPress={() => setInspectTx(null)}>
                <Text style={styles.dialogSaveText}>Tutup</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL KELOLA PERIODE (EDIT & HAPUS) */}
      <Modal
        visible={managePeriodModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setManagePeriodModal((prev) => ({ ...prev, visible: false }))}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.dialogBox}>
            {!managePeriodModal.confirmDelete ? (
              <>
                <Text style={styles.dialogTitle}>Kelola Periode</Text>

                <Text style={styles.summaryLabel}>Label Periode</Text>
                <TextInput
                  style={[styles.dialogInput, { marginTop: 4 }]}
                  value={managePeriodModal.label}
                  onChangeText={(v) => setManagePeriodModal((prev) => ({ ...prev, label: v }))}
                  placeholder="Contoh: 15 Des – 21 Des"
                  placeholderTextColor={COLORS.textMuted}
                />

                <Text style={styles.summaryLabel}>Keterangan / Tag</Text>
                <TextInput
                  style={[styles.dialogInput, { marginTop: 4 }]}
                  value={managePeriodModal.tag}
                  onChangeText={(v) => setManagePeriodModal((prev) => ({ ...prev, tag: v }))}
                  placeholder="Contoh: Normal 7 Hari / Perkiraan"
                  placeholderTextColor={COLORS.textMuted}
                />

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.summaryLabel}>Mulai (YYYY-MM-DD)</Text>
                    <TextInput
                      style={[styles.dialogInput, { marginTop: 4 }]}
                      value={managePeriodModal.startDate}
                      onChangeText={(v) => setManagePeriodModal((prev) => ({ ...prev, startDate: v }))}
                      placeholder="2026-12-15"
                      placeholderTextColor={COLORS.textMuted}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.summaryLabel}>Selesai (YYYY-MM-DD)</Text>
                    <TextInput
                      style={[styles.dialogInput, { marginTop: 4 }]}
                      value={managePeriodModal.endDate}
                      onChangeText={(v) => setManagePeriodModal((prev) => ({ ...prev, endDate: v }))}
                      placeholder="2026-12-21"
                      placeholderTextColor={COLORS.textMuted}
                    />
                  </View>
                </View>

                <Text style={styles.summaryLabel}>Pemasukan Utama (Rp)</Text>
                <TextInput
                  style={[styles.dialogInput, { marginTop: 4 }]}
                  keyboardType="numeric"
                  value={managePeriodModal.mainIncome}
                  onChangeText={(v) => setManagePeriodModal((prev) => ({ ...prev, mainIncome: v }))}
                />

                <Text style={styles.summaryLabel}>Batas Anggaran Jajan (Rp)</Text>
                <TextInput
                  style={[styles.dialogInput, { marginTop: 4 }]}
                  keyboardType="numeric"
                  value={managePeriodModal.snackLimit}
                  onChangeText={(v) => setManagePeriodModal((prev) => ({ ...prev, snackLimit: v }))}
                />

                <View style={styles.dialogActions}>
                  <TouchableOpacity
                    style={styles.dialogCancel}
                    onPress={() => setManagePeriodModal((prev) => ({ ...prev, visible: false }))}
                  >
                    <Text style={styles.dialogCancelText}>Batal</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.dialogSave} onPress={handleSaveManagePeriod}>
                    <Text style={styles.dialogSaveText}>Simpan</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.deleteTriggerBtn}
                  onPress={() => setManagePeriodModal((prev) => ({ ...prev, confirmDelete: true }))}
                >
                  <Text style={styles.deleteTriggerText}>Hapus Periode Ini</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={[styles.dialogTitle, { color: COLORS.coral }]}>Hapus Periode?</Text>
                <Text style={styles.deleteWarningText}>
                  Seluruh catatan makan, jajan, dan transaksi di periode "{activePeriod?.label}" akan dihapus permanen.
                </Text>
                <View style={styles.dialogActions}>
                  <TouchableOpacity
                    style={styles.dialogCancel}
                    onPress={() => setManagePeriodModal((prev) => ({ ...prev, confirmDelete: false }))}
                  >
                    <Text style={styles.dialogCancelText}>Batal</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.dialogDangerBtn} onPress={handleDeletePeriod}>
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
  container: { flex: 1, backgroundColor: COLORS.canvas },
  header: { backgroundColor: COLORS.canvas, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: COLORS.borderDark },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  backButton: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  backIcon: { fontSize: 24, color: COLORS.mint, fontWeight: 'bold', marginRight: 4 },
  backText: { fontSize: 12, fontWeight: '600', color: COLORS.mint },
  headerTitleContainer: { alignItems: 'center' },
  headerTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textMain },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lockBadge: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderDark, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  lockText: { fontSize: 10, color: COLORS.textMuted },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.mint },
  moreBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderDark,
  },
  moreBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 1,
  },
  filterBar: { flexDirection: 'row', marginBottom: 8 },
  filterPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderDark, marginRight: 6 },
  activeFilterPill: { backgroundColor: COLORS.badgeBg, borderColor: COLORS.mint },
  filterText: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  activeFilterText: { color: COLORS.mint },
  periodBar: { flexDirection: 'row', marginBottom: 10 },
  periodPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderDark, marginRight: 6 },
  activePeriodPill: { borderColor: COLORS.mint },
  periodText: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  activePeriodText: { color: COLORS.textMain },
  addPeriodButton: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: COLORS.badgeBg, justifyContent: 'center' },
  addPeriodText: { fontSize: 11, fontWeight: '700', color: COLORS.mint },
  summaryCard: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderDark, borderRadius: 20, padding: 10, flexDirection: 'row' },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryBorder: { borderLeftWidth: 1, borderRightWidth: 1, borderLeftColor: COLORS.borderDark, borderRightColor: COLORS.borderDark },
  summaryLabel: { fontSize: 10, color: COLORS.textMuted },
  summaryValue: { fontSize: 12, fontWeight: '700', color: COLORS.textMain, marginTop: 2 },
  coralText: { color: COLORS.coral, fontWeight: '800' },
  tabContainer: { flexDirection: 'row', backgroundColor: COLORS.canvas, borderBottomWidth: 1, borderBottomColor: COLORS.borderDark, paddingHorizontal: 8 },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor: COLORS.mint },
  tabText: { fontSize: 10, fontWeight: '600', color: COLORS.textMuted },
  activeTabText: { color: COLORS.mint, fontWeight: '700' },
  tabContent: { flex: 1 },
  tabContentInner: { padding: 16 },
  panel: { gap: 16 },
  sectionCard: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderDark, borderRadius: 20, padding: 14 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { fontSize: 10, fontWeight: '800', color: COLORS.mint, letterSpacing: 1 },
  sectionTotal: { fontSize: 11, fontWeight: '700', color: COLORS.badgeText },
  sectionTotalMuted: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9 },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowLabel: { fontSize: 12, color: COLORS.textMuted },
  rowValueBadge: { fontSize: 12, fontWeight: '700', color: COLORS.badgeText },
  rowMainText: { fontSize: 12, fontWeight: '600', color: COLORS.textMain },
  rowSubText: { fontSize: 10, color: COLORS.textMuted, marginTop: 2 },
  rowSubTextRed: { fontSize: 10, color: COLORS.coral, marginTop: 2 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowValueMint: { fontSize: 12, fontWeight: '700', color: COLORS.mint },
  rowValueMain: { fontSize: 12, fontWeight: '700', color: COLORS.textMain },
  editIcon: { fontSize: 12, color: COLORS.textMuted },
  chevron: { fontSize: 18, color: COLORS.textMuted },
  subSection: { marginTop: 6, paddingTop: 6 },
  subHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  subTitle: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  addSmallBtn: { backgroundColor: COLORS.badgeBg, borderWidth: 1, borderColor: 'rgba(46, 111, 86, 0.25)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  addSmallBtnText: { fontSize: 10, fontWeight: '700', color: COLORS.mint },
  emptyBox: { paddingVertical: 8, alignItems: 'center' },
  emptyText: { fontSize: 11, color: COLORS.textMuted, fontStyle: 'italic' },
  autoBadge: { backgroundColor: COLORS.badgeBg, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  autoBadgeText: { fontSize: 9, fontWeight: '800', color: COLORS.badgeText },
  addBtn: { backgroundColor: COLORS.badgeBg, borderWidth: 1, borderColor: 'rgba(46, 111, 86, 0.25)', borderRadius: 12, paddingVertical: 10, alignItems: 'center', marginTop: 6 },
  addBtnText: { fontSize: 12, fontWeight: '600', color: COLORS.mint },
  fab: { position: 'absolute', right: 24, width: 56, height: 56, borderRadius: 16, backgroundColor: COLORS.mint, alignItems: 'center', justifyContent: 'center', elevation: 8 },
  fabIcon: { fontSize: 28, color: '#FFFFFF', fontWeight: '700' },
  infoCard: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderDark, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  infoLabel: { fontSize: 10, color: COLORS.textMuted },
  infoValue: { fontSize: 16, fontWeight: '800', color: COLORS.mint, marginTop: 2 },
  autoBadgeLarge: { backgroundColor: COLORS.badgeBg, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  autoBadgeTextLarge: { fontSize: 10, fontWeight: '700', color: COLORS.badgeText },
  dayCard: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderDark, borderRadius: 20, padding: 14, marginBottom: 10 },
  dayHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  dayTitle: { fontSize: 12, fontWeight: '700', color: COLORS.textMain },
  daySubtotal: { fontSize: 12, fontWeight: '700', color: COLORS.mint },
  sessionRow: { flexDirection: 'row', gap: 8 },
  sessionItem: { flex: 1, backgroundColor: COLORS.canvas, borderRadius: 12, padding: 8, alignItems: 'center' },
  sessionLabel: { fontSize: 8, fontWeight: '800', color: COLORS.textMuted, marginBottom: 4 },
  sessionPriceActive: { fontSize: 10, fontWeight: '700', color: COLORS.textMain },
  sessionPriceEmpty: { fontSize: 10, color: COLORS.mint },
  foodMini: { fontSize: 9, color: COLORS.textMuted, marginTop: 2 },
  snackCard: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderDark, borderRadius: 18, padding: 14, marginBottom: 8 },
  snackHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  snackItems: { fontSize: 11, color: COLORS.textMuted },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20 },
  dialogBox: { backgroundColor: COLORS.surface, borderRadius: 22, padding: 20, borderWidth: 1, borderColor: COLORS.borderDark },
  sheetBox: { backgroundColor: COLORS.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, borderTopWidth: 2, borderTopColor: COLORS.mint },
  dialogTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textMain, marginBottom: 12 },
  dialogInput: { backgroundColor: COLORS.canvas, borderWidth: 1, borderColor: COLORS.borderDark, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: COLORS.textMain, fontSize: 13, marginBottom: 12 },
  dialogActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  dialogCancel: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: COLORS.canvas, alignItems: 'center' },
  dialogCancelText: { color: COLORS.textMuted, fontWeight: '600', fontSize: 13 },
  dialogSave: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: COLORS.mint, alignItems: 'center' },
  dialogSaveText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  optionBtn: { backgroundColor: COLORS.canvas, borderWidth: 1, borderColor: COLORS.borderDark, borderRadius: 14, padding: 14, marginBottom: 10 },
  optionTitle: { fontSize: 13, fontWeight: '700', color: COLORS.mint, marginBottom: 2 },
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

export default SchemaDashboard;