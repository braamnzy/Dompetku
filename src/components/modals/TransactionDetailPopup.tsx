import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Dimensions } from 'react-native';
import { COLORS } from '../../theme/colors';
import { Transaction } from '../../db/types';

interface TransactionDetailProps {
  visible: boolean;
  transaction: Transaction | null;
  onClose: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
}

const TransactionDetailPopup = ({ visible, transaction, onClose, onEdit, onDelete }: TransactionDetailProps) => {
  if (!transaction) return null;

  const formattedDate = new Date(transaction.transaction_at).toLocaleString('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.popup}>
          <View style={styles.header}>
            <View>
              <Text style={styles.badge}>{transaction.section.replace('_', ' ')}</Text>
              <Text style={styles.title}>{transaction.title}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.body}>
            <View style={styles.infoRow}>
              <Text style={styles.label}>Nominal</Text>
              <Text style={styles.amount}>Rp {transaction.amount.toLocaleString('id-ID')}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.label}>Tanggal & Waktu</Text>
              <Text style={styles.value}>{formattedDate}</Text>
            </View>
            {transaction.note && (
              <View style={styles.infoRow}>
                <Text style={styles.label}>Catatan</Text>
                <Text style={styles.value}>{transaction.note}</Text>
              </View>
            )}
          </View>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.editBtn} onPress={() => onEdit(transaction)}>
              <Text style={styles.editBtnText}>Edit Data</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.deleteBtn} onPress={() => onDelete(transaction.id)}>
              <Text style={styles.deleteBtnText}>Hapus</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  popup: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: `${COLORS.mint}60`,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  badge: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.badgeText,
    backgroundColor: COLORS.badgeBg,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textMain,
  },
  closeBtn: {
    padding: 4,
  },
  closeText: {
    fontSize: 16,
    color: COLORS.textMuted,
  },
  body: {
    gap: 16,
    marginBottom: 24,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  label: {
    fontSize: 12,
    color: COLORS.textMuted,
    flex: 1,
  },
  amount: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.mint,
  },
  value: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMain,
    textAlign: 'right',
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
  },
  editBtn: {
    flex: 1,
    backgroundColor: COLORS.mint,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  editBtnText: {
    color: COLORS.canvas,
    fontWeight: '700',
    fontSize: 13,
  },
  deleteBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.coral,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  deleteBtnText: {
    color: COLORS.coral,
    fontWeight: '700',
    fontSize: 13,
  },
});

export default TransactionDetailPopup;
