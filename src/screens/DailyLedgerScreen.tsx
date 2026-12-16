import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView } from 'react-native';
import { COLORS } from '../theme/colors';

const DailyLedgerScreen = ({ onBack }: any) => {
  const [subView, setSubView] = useState<'list' | 'week' | 'month'>('list');

  const mockLedger = [
    { id: '1', time: '16 Des • 08:15', flow: 'IN', category: 'Pemasukan Utama', note: 'Transfer Mingguan', amount: 500000, balance: 500000 },
    { id: '2', time: '16 Des • 09:00', flow: 'OUT', category: 'Bensin', note: 'Pertalite Full Tank', amount: 45000, balance: 455000 },
    { id: '3', time: '16 Des • 12:30', flow: 'OUT', category: 'Makan', note: 'Nasi Padang', amount: 18000, balance: 437000 },
    { id: '4', time: '16 Des • 19:45', flow: 'OUT', category: 'Makan', note: 'Sate Ayam', amount: 25000, balance: 412000 },
    { id: '5', time: '17 Des • 10:15', flow: 'OUT', category: 'Galon', note: 'Isi ulang', amount: 20000, balance: 392000 },
    { id: '6', time: '17 Des • 14:00', flow: 'OUT', category: 'Jajan', note: 'Kopi Kenangan', amount: 30000, balance: 362000 },
    { id: '7', time: '17 Des • 16:50', flow: 'OUT', category: 'Laundry', note: '3 kg cuci kering', amount: 20000, balance: 342000 },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.topRow}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Text style={styles.backIcon}>‹</Text>
            <Text style={styles.backText}>Skema</Text>
          </TouchableOpacity>
          <View style={styles.titleBox}>
            <Text style={styles.titleText}>Buku Kas Harian</Text>
            <Text style={styles.subtitleText}>Tabel Kronologis • Saldo Berjalan</Text>
          </View>
          <View style={styles.typeBadge}>
             <Text style={styles.typeBadgeText}>HARIAN</Text>
          </View>
        </View>

        <View style={styles.balanceCard}>
          <View>
            <Text style={styles.balanceLabel}>Sisa Saldo Berjalan</Text>
            <Text style={styles.balanceValue}>Rp 342.000</Text>
          </View>
          <TouchableOpacity style={styles.recordButton}>
            <Text style={styles.recordButtonText}>+ Catat Kas</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.filterGrid}>
          <TouchableOpacity 
            style={[styles.filterBtn, subView === 'list' && styles.filterBtnActive]}
            onPress={() => setSubView('list')}
          >
            <Text style={[styles.filterBtnText, subView === 'list' && styles.filterBtnTextActive]}>Tabel Harian</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.filterBtn, subView === 'week' && styles.filterBtnActive]}
            onPress={() => setSubView('week')}
          >
            <Text style={[styles.filterBtnText, subView === 'week' && styles.filterBtnTextActive]}>Rekap Minggu</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.filterBtn, subView === 'month' && styles.filterBtnActive]}
            onPress={() => setSubView('month')}
          >
            <Text style={[styles.filterBtnText, subView === 'month' && styles.filterBtnTextActive]}>Rekap Bulan</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {subView === 'list' && (
          <View style={styles.ledgerList}>
            {mockLedger.reverse().map((item) => (
              <View key={item.id} style={styles.ledgerRow}>
                <View style={styles.rowTop}>
                  <Text style={styles.rowTime}>{item.time}</Text>
                  <Text style={[styles.rowAmount, item.flow === 'IN' ? styles.textMint : styles.textCoral]}>
                    {item.flow === 'IN' ? '+' : '-'} Rp {item.amount.toLocaleString()}
                  </Text>
                </View>
                <View style={styles.rowMiddle}>
                  <Text style={styles.rowCategory}>{item.category}</Text>
                  <Text style={styles.rowBalance}>Saldo: Rp {item.balance.toLocaleString()}</Text>
                </View>
                {item.note && <Text style={styles.rowNote}>{item.note}</Text>}
              </View>
            ))}
          </View>
        )}

        {subView === 'week' && (
          <View style={styles.recapCard}>
             <Text style={styles.recapTitle}>Rekapan Mingguan (14 – 20 Des)</Text>
             <View style={styles.recapItem}>
               <Text style={styles.recapLabel}>Total Pemasukan</Text>
               <Text style={[styles.recapVal, styles.textMint]}>Rp 500.000</Text>
             </View>
             <View style={styles.recapItem}>
               <Text style={styles.recapLabel}>Total Pengeluaran</Text>
               <Text style={[styles.recapVal, styles.textCoral]}>Rp 158.000</Text>
             </View>
             <View style={[styles.recapItem, styles.recapTotal]}>
               <Text style={styles.recapLabelBold}>Surplus Mingguan</Text>
               <Text style={[styles.recapValBold, styles.textMint]}>Rp 342.000</Text>
             </View>
          </View>
        )}

        {subView === 'month' && (
           <View style={styles.recapCard}>
            <Text style={styles.recapTitle}>Rekapan Bulanan (Desember 2026)</Text>
            <View style={styles.recapItem}>
              <Text style={styles.recapLabel}>Akumulasi Pemasukan</Text>
              <Text style={[styles.recapVal, styles.textMint]}>Rp 2.150.000</Text>
            </View>
            <View style={styles.recapItem}>
              <Text style={styles.recapLabel}>Akumulasi Pengeluaran</Text>
              <Text style={[styles.recapVal, styles.textCoral]}>Rp 1.420.000</Text>
            </View>
            <View style={[styles.recapItem, styles.recapTotal]}>
              <Text style={styles.recapLabelBold}>Net Cashflow Bulanan</Text>
              <Text style={[styles.recapValBold, styles.textMint]}>Rp 730.000</Text>
            </View>
         </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.canvas,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: COLORS.canvas,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderDark,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backIcon: {
    fontSize: 24,
    color: COLORS.mint,
    marginRight: 4,
  },
  backText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.mint,
  },
  titleBox: {
    alignItems: 'center',
  },
  titleText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textMain,
  },
  subtitleText: {
    fontSize: 10,
    color: COLORS.textMuted,
  },
  typeBadge: {
    backgroundColor: COLORS.badgeBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  typeBadgeText: {
    color: COLORS.badgeText,
    fontSize: 10,
    fontWeight: '700',
  },
  balanceCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderDark,
    borderRadius: 20,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  balanceLabel: {
    fontSize: 10,
    color: COLORS.textMuted,
  },
  balanceValue: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.mint,
  },
  recordButton: {
    backgroundColor: COLORS.mint,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  recordButtonText: {
    color: COLORS.canvas,
    fontSize: 12,
    fontWeight: '700',
  },
  filterGrid: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderDark,
    gap: 4,
  },
  filterBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  filterBtnActive: {
    backgroundColor: COLORS.mint,
  },
  filterBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  filterBtnTextActive: {
    color: COLORS.canvas,
    fontWeight: '700',
  },
  content: {
    padding: 16,
  },
  ledgerList: {
    gap: 10,
  },
  ledgerRow: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderDark,
    borderRadius: 16,
    padding: 12,
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  rowTime: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  rowAmount: {
    fontSize: 13,
    fontWeight: '800',
  },
  rowMiddle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowCategory: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMain,
  },
  rowBalance: {
    fontSize: 10,
    color: COLORS.textMuted,
  },
  rowNote: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 4,
    fontStyle: 'italic',
  },
  textMint: {
    color: COLORS.mint,
  },
  textCoral: {
    color: COLORS.coral,
  },
  recapCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderDark,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  recapTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.mint,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  recapItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(39, 61, 50, 0.6)',
  },
  recapLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  recapVal: {
    fontSize: 12,
    fontWeight: '700',
  },
  recapTotal: {
    borderBottomWidth: 0,
    marginTop: 4,
  },
  recapLabelBold: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMain,
  },
  recapValBold: {
    fontSize: 14,
    fontWeight: '800',
  },
});

export default DailyLedgerScreen;
