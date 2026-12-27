import type { AppData, Category } from './types'

export const CATEGORIES: Category[] = ['ضريبي 1', 'ضريبي 2', 'ضريبي 3', 'ضريبي 4', 'حكومي 1', 'حكومي 2', 'أورنج']

export const initialData: AppData = {
  customers: [
    { id: 'c1', name: 'شركة النور للتجارة', phone: '01012345678', category: 'ضريبي 1', createdAt: '2026-07-12', archived: false },
    { id: 'c2', name: 'مؤسسة الأفق', phone: '01123456789', category: 'حكومي 1', createdAt: '2026-07-10', archived: false },
    { id: 'c3', name: 'أحمد محمود عبد الله', phone: '01234567890', category: 'أورنج', createdAt: '2026-07-08', archived: false },
    { id: 'c4', name: 'شركة الرواد للخدمات', phone: '01512345678', category: 'ضريبي 2', createdAt: '2026-07-04', archived: false },
    { id: 'c5', name: 'مكتب الصفوة الهندسي', phone: '01098765432', category: 'حكومي 2', createdAt: '2026-07-01', archived: false },
    { id: 'c6', name: 'مصنع المستقبل', phone: '01187654321', category: 'ضريبي 3', createdAt: '2026-06-26', archived: false },
    { id: 'c7', name: 'شركة مدار للاستيراد', phone: '01287654321', category: 'ضريبي 4', createdAt: '2026-06-20', archived: false },
  ],
  invoices: [
    { id: 'i1', number: 'INV-240701', customerId: 'c1', total: 48500, date: '2026-07-12', notes: 'خدمات محاسبية للربع الثاني' },
    { id: 'i2', number: 'INV-240702', customerId: 'c2', total: 32750, date: '2026-07-10', notes: '' },
    { id: 'i3', number: 'INV-240703', customerId: 'c3', total: 18900, date: '2026-07-08', notes: 'مراجعة الإقرار الضريبي' },
    { id: 'i4', number: 'INV-240704', customerId: 'c4', total: 62400, date: '2026-07-04', notes: '' },
    { id: 'i5', number: 'INV-240705', customerId: 'c5', total: 41500, date: '2026-07-01', notes: 'دفعة مقدمة متفق عليها' },
    { id: 'i6', number: 'INV-240706', customerId: 'c6', total: 27600, date: '2026-06-26', notes: '' },
    { id: 'i7', number: 'INV-240707', customerId: 'c7', total: 53900, date: '2026-06-20', notes: '' },
  ],
  payments: [
    { id: 'p1', invoiceId: 'i1', amount: 30000, createdAt: '2026-07-15T10:20:00.000Z', note: 'تحويل بنكي' },
    { id: 'p2', invoiceId: 'i1', amount: 10000, createdAt: '2026-07-18T13:05:00.000Z', note: 'دفعة ثانية' },
    { id: 'p3', invoiceId: 'i2', amount: 32750, createdAt: '2026-07-13T09:30:00.000Z', note: 'تم السداد بالكامل' },
    { id: 'p4', invoiceId: 'i3', amount: 8900, createdAt: '2026-07-12T14:10:00.000Z', note: 'نقداً' },
    { id: 'p5', invoiceId: 'i4', amount: 25000, createdAt: '2026-07-10T11:40:00.000Z', note: 'تحويل بنكي' },
    { id: 'p6', invoiceId: 'i5', amount: 41500, createdAt: '2026-07-07T08:15:00.000Z', note: 'دفعة مقدمة' },
    { id: 'p7', invoiceId: 'i6', amount: 12000, createdAt: '2026-07-05T12:00:00.000Z', note: '' },
    { id: 'p8', invoiceId: 'i7', amount: 20000, createdAt: '2026-07-02T10:00:00.000Z', note: 'تحويل بنكي' },
  ],
  activities: [
    { id: 'a1', type: 'payment', title: 'تسجيل دفعة جديدة', subject: 'INV-240701', details: 'تم تسجيل 10,000 ج.م', createdAt: '2026-07-18T13:05:00.000Z' },
    { id: 'a2', type: 'create', title: 'إضافة عميل وفاتورة', subject: 'شركة النور للتجارة', details: 'فاتورة INV-240701 بقيمة 48,500 ج.م', createdAt: '2026-07-12T09:00:00.000Z' },
    { id: 'a3', type: 'payment', title: 'تسجيل دفعة جديدة', subject: 'INV-240702', details: 'تم تسجيل 32,750 ج.م', createdAt: '2026-07-13T09:30:00.000Z' },
  ],
}
