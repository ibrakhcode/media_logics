import { findPayment, updatePayment, type StoredPayment } from '@/lib/payment-store';
import { issueVouchers } from '@/lib/issue-voucher';

export async function confirmStoredPayment(id: string): Promise<{ item: StoredPayment | null; warning: string; message: string }> {
  const item = await findPayment(id);
  if (!item) return { item: null, warning: '', message: 'Payment was not found.' };
  if (item.status === 'confirmed' && item.voucherToken) {
    return { item, warning: '', message: `Already confirmed. Voucher ${item.voucherToken}.` };
  }
  if (item.status === 'rejected') return { item, warning: '', message: 'This payment was rejected.' };
  const issued = await issueVouchers(item.packageId, 1, 'CODE6');
  const voucher = issued.data[0];
  const next = await updatePayment(id, {
    status: 'confirmed',
    confirmedAt: new Date().toISOString(),
    voucherId: voucher?.id,
    voucherToken: voucher?.token,
  });
  return {
    item: next,
    warning: issued.warning || '',
    message: voucher ? `Payment received. Voucher ${voucher.token}.` : 'Payment confirmed.',
  };
}
