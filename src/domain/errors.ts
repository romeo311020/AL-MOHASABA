const MESSAGES: Record<string, string> = {
  PAYMENT_EXCEEDS_REMAINING: 'المبلغ أكبر من المتبقي على الفاتورة. حدّث الصفحة لرؤية المتبقي الحالي.',
  TOTAL_BELOW_PAID: 'لا يمكن أن يقل إجمالي الفاتورة عن مجموع الدفعات المسجلة.',
  INVALID_AMOUNT: 'المبلغ غير صالح.',
  STALE_RECORD: 'تغيّرت البيانات بعد فتح النموذج. أغلقه وافتحه من جديد ثم أعد التعديل.',
  REQUEST_REUSED: 'سُجلت هذه العملية من قبل بقيم مختلفة. أغلق النموذج وراجع السجل قبل إعادة المحاولة.',
  INVOICE_ARCHIVED: 'الفاتورة مؤرشفة. استعدها أولًا.',
  INVOICE_NOT_FOUND: 'الفاتورة غير موجودة.',
  CUSTOMER_NOT_AVAILABLE: 'العميل غير موجود أو مؤرشف.',
  NOT_AUTHORIZED: 'هذا الحساب غير مصرح له.',
}

export class AppError extends Error {
  network: boolean
  constructor(message: string, network = false) {
    super(message)
    this.network = network
  }
}

/** Turns backend errors into safe Arabic messages; raw database details are never shown. */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error
  const e = (error ?? {}) as { message?: string; code?: string }
  const raw = e.message ?? ''
  const known = Object.keys(MESSAGES).find((k) => raw.includes(k))
  if (known) return new AppError(MESSAGES[known])
  if (/fetch|network|load failed|abort|timeout/i.test(raw)) return new AppError('تعذر الاتصال بالخادم. تحقق من الإنترنت ثم أعد المحاولة.', true)
  if (e.code === '23514' || e.code === '22P02') return new AppError('إحدى القيم المدخلة غير مقبولة. راجع الحقول.')
  if (e.code === 'PGRST301' || /jwt/i.test(raw)) return new AppError('انتهت الجلسة. سجّل الدخول من جديد.')
  return new AppError('تعذر إتمام العملية. أعد المحاولة، وإن تكرر الخطأ راجع سجلات Supabase.')
}
