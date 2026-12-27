import { useState } from 'react'
import { Download, LogOut, RefreshCw } from 'lucide-react'
import { useAuth } from '../app/auth'
import { useData, useQuery } from '../app/data'
import { useTheme } from '../app/theme'
import * as api from '../services/api'
import { downloadText, readLegacy } from '../services/files'
import { dateTime, num, today } from '../domain/format'
import { toAppError } from '../domain/errors'
import { PageHeader, Panel } from '../components/ui'

const TABLE_NAMES: Record<string, string> = { app_owner: 'المالك المصرح', customers: 'العملاء', invoices: 'الفواتير', payments: 'الدفعات', activity_logs: 'سجل العمليات' }

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const { state, signOut } = useAuth()
  const { lastSync, syncFailed, online, notify } = useData()
  const status = useQuery('system-status', api.systemStatus)
  const [exporting, setExporting] = useState(false)
  const [legacy] = useState(readLegacy)
  const session = state.status === 'owner' ? state.session : null

  const exportData = async () => {
    setExporting(true)
    try {
      const data = await api.exportAll()
      downloadText(`al-mohasaba-export-${today()}.json`, JSON.stringify({ exported_at: new Date().toISOString(), ...data }, null, 2))
      notify('تم تجهيز ملف التصدير. تأكد من وجوده في مجلد التنزيلات.')
    } catch (e) {
      notify(toAppError(e).message)
    } finally {
      setExporting(false)
    }
  }
  const connection = status.loading ? 'جارٍ الفحص…' : status.error ? `فشل الفحص: ${status.error.message}` : status.data ? `استجابت خلال ${num(status.data.latency)} مللي ثانية` : '—'

  return (
    <>
      <PageHeader title="الإعدادات" />
      <div className="stack narrow">
        <Panel title="المظهر">
          <div className="segmented" role="group" aria-label="المظهر">
            <button type="button" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>فاتح</button>
            <button type="button" aria-pressed={theme === 'navy'} onClick={() => setTheme('navy')}>كحلي</button>
          </div>
        </Panel>
        <Panel title="حالة النظام" action={<button type="button" className="btn btn-small" onClick={status.reload}><RefreshCw size={15} />فحص الآن</button>}>
          <dl className="status-list">
            <div><dt>قاعدة البيانات</dt><dd className={status.error ? 'due-text' : ''}>{connection}</dd></div>
            {status.data && !status.error && <div><dt>وقت آخر فحص ناجح</dt><dd>{dateTime(status.data.checkedAt)}</dd></div>}
            <div><dt>آخر تحميل ناجح للبيانات</dt><dd>{lastSync ? dateTime(lastSync) : 'لم يحدث بعد'}{syncFailed && ' (فشلت المحاولة الأخيرة)'}</dd></div>
            <div><dt>اتصال الجهاز بالشبكة</dt><dd>{online ? 'المتصفح يبلغ بوجود شبكة' : 'غير متصل'}</dd></div>
          </dl>
          {status.data && !status.error && (
            <>
              <h3>أمان مستوى الصفوف (RLS) كما قرأته من قاعدة البيانات</h3>
              <dl className="status-list">{Object.entries(status.data.rls).map(([t, on]) => <div key={t}><dt>{TABLE_NAMES[t] ?? t}</dt><dd className={on ? 'paid-text' : 'due-text'}>{on ? 'مفعّل' : 'غير مفعّل'}</dd></div>)}</dl>
              <p className="muted">هذا يثبت تفعيل RLS فقط. اختبار الصلاحيات الكامل موجود في tests/security.test.mjs.</p>
            </>
          )}
        </Panel>
        <Panel title="البيانات">
          <p className="muted">العملة: الجنيه المصري. تنزيل نسخة JSON من العملاء والفواتير والدفعات وسجل العمليات. هذا ملف تصدير وليس نظام نسخ احتياطي تلقائي.</p>
          <button type="button" className="btn" onClick={() => void exportData()} disabled={exporting}><Download size={16} />{exporting ? 'جارٍ التجهيز…' : 'تصدير البيانات'}</button>
        </Panel>
        {legacy && (
          <Panel title="بيانات النسخة القديمة في هذا المتصفح">
            <p>{legacy.userRecords === null ? 'يوجد محتوى محفوظ لا يمكن تحليله.' : legacy.userRecords === 0 ? 'الموجود هو البيانات التجريبية الأصلية فقط (بحسب المعرّفات). قد تكون عُدّلت قيمها، فراجع الملف إن شككت.' : `يوجد ${num(legacy.userRecords)} سجل ليس من البيانات التجريبية.`}</p>
            <p className="muted">لا ينقلها التطبيق إلى قاعدة البيانات ولا يحذفها.</p>
            <button type="button" className="btn" onClick={() => downloadText(`al-mohasaba-old-local-data-${today()}.json`, legacy.raw)}><Download size={16} />تنزيل البيانات القديمة</button>
          </Panel>
        )}
        <Panel title="الحساب">
          <p><bdi dir="ltr">{session?.user.email}</bdi></p>
          <button type="button" className="btn" onClick={() => void signOut()}><LogOut size={16} />تسجيل الخروج</button>
        </Panel>
      </div>
    </>
  )
}
