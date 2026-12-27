"""Browser end-to-end + responsive checks. Writes test data: use a disposable project only.

Env: APP_URL, TEST_OWNER_EMAIL, TEST_OWNER_PASSWORD, TEST_INTRUDER_EMAIL, TEST_INTRUDER_PASSWORD
Run: pip install playwright && playwright install chromium && python3 tests/e2e.py [screenshot-dir]
"""
import os, re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

URL = os.environ['APP_URL'].rstrip('/')
SHOTS = Path(sys.argv[1] if len(sys.argv) > 1 else 'test-screenshots'); SHOTS.mkdir(exist_ok=True)
WIDTHS = [360, 390, 430, 768, 1024, 1440]
passed, problems, console = [], [], []

def step(name):
    passed.append(name); print('PASS', name, flush=True)

def login(page, who):
    page.get_by_label('البريد الإلكتروني').fill(os.environ[f'TEST_{who}_EMAIL'])
    page.locator('#password').fill(os.environ[f'TEST_{who}_PASSWORD'])
    page.get_by_role('button', name='دخول', exact=True).click()

def field(scope, label):
    return scope.get_by_label(re.compile('^' + re.escape(label)))

with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, locale='ar-EG', accept_downloads=True)
    page = ctx.new_page()
    page.set_default_timeout(10000)
    page.on('pageerror', lambda e: console.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and console.append(m.text))

    page.goto(URL + '/customers')
    expect(page.get_by_role('heading', name='تسجيل الدخول')).to_be_visible()
    step('signed-out visitor only sees the login screen')
    login(page, 'INTRUDER')
    expect(page.get_by_text('غير مصرح له')).to_be_visible()
    expect(page.get_by_role('heading', name='تسجيل الدخول')).to_be_visible()
    step('non-owner account is rejected')
    login(page, 'OWNER')
    expect(page.get_by_role('heading', name='العملاء')).to_be_visible()
    page.reload()
    expect(page.get_by_role('heading', name='العملاء')).to_be_visible()
    step('owner signs in and the session survives reload')

    page.goto(URL + '/new')
    field(page, 'اسم العميل').fill('شركة الاختبار للتوريدات والمقاولات العمومية')
    field(page, 'رقم الموبايل').fill('٠١٠١٢٣٤٥٦٧٨')
    field(page, 'الفئة').select_option('حكومي 1')
    field(page, 'إجمالي الفاتورة').fill('125000.50')
    field(page, 'المدفوع الآن').fill('25000')
    page.get_by_role('button', name='حفظ', exact=True).dblclick()
    expect(page.get_by_role('heading', name=re.compile('^فاتورة INV-'))).to_be_visible()
    invoice_url = page.url
    number = page.get_by_role('heading', level=1).inner_text().split()[-1]
    expect(page.locator('.balance strong')).to_contain_text('100,000.5')
    step('create customer + invoice (double click); remaining computed by database')
    page.goto(URL + '/customers')
    expect(page.locator('tbody tr')).to_have_count(1)
    step('double click created exactly one record')

    page.goto(invoice_url)
    page.get_by_role('button', name='تسجيل دفعة').click()
    dlg = page.get_by_role('dialog')
    field(dlg, 'مبلغ الدفعة').fill('999999')
    dlg.get_by_role('button', name='حفظ الدفعة').click()
    expect(dlg.get_by_role('alert')).to_contain_text('يتجاوز المتبقي')
    step('overpayment blocked in the form')

    # server commits, then the response is lost: the retry must not record a second payment
    def lose_response(route):
        route.fetch(); route.abort()
    page.route('**/rpc/add_payment', lose_response)
    field(dlg, 'مبلغ الدفعة').fill('10000')
    dlg.get_by_role('button', name='حفظ الدفعة').click()
    expect(dlg.get_by_role('alert')).to_contain_text('لم يتأكد حفظ العملية')
    expect(field(dlg, 'مبلغ الدفعة')).to_have_value('10000')
    page.unroute('**/rpc/add_payment')
    dlg.get_by_role('button', name='حفظ الدفعة').click()
    expect(page.get_by_role('dialog')).to_have_count(0)
    expect(page.locator('.balance strong')).to_contain_text('90,000.5')
    expect(page.locator('.panel', has=page.get_by_role('heading', name='الدفعات', exact=True)).locator('.rows li')).to_have_count(2)
    step('lost response: form keeps data, retry records the payment once, balance updates')

    page.get_by_role('button', name='تعديل').click()
    dlg = page.get_by_role('dialog')
    field(dlg, 'الإجمالي').fill('100')
    dlg.get_by_role('button', name='حفظ التعديلات').click()
    expect(dlg.get_by_role('alert')).to_contain_text('لا يمكن أن يقل')
    field(dlg, 'الإجمالي').fill('130000')
    dlg.get_by_role('button', name='حفظ التعديلات').click()
    expect(page.locator('.balance strong')).to_contain_text('95,000')
    step('invoice edit validated and saved')

    page.goto(URL + '/customers')
    page.locator('.row-link').first.click()
    page.get_by_role('button', name='تعديل').click()
    dlg = page.get_by_role('dialog')
    field(dlg, 'الفئة').select_option('أورنج')
    dlg.get_by_role('button', name='حفظ التعديلات').click()
    expect(page.locator('.page-header p')).to_contain_text('أورنج')
    page.get_by_role('button', name='فاتورة جديدة').click()
    dlg = page.get_by_role('dialog')
    field(dlg, 'إجمالي الفاتورة').fill('5000')
    dlg.get_by_role('button', name='إنشاء الفاتورة').click()
    expect(page.get_by_role('heading', name=re.compile('^فاتورة INV-'))).to_be_visible()
    second_url = page.url
    step('category change and second invoice for an existing customer')

    page.get_by_role('button', name='أرشفة').click()
    page.get_by_role('dialog').get_by_role('button', name='أرشفة').click()
    expect(page.get_by_text('لا تدخل في الإجماليات')).to_be_visible()
    page.goto(URL + '/')
    expect(page.locator('.balance strong')).to_contain_text('95,000')
    page.goto(second_url)
    page.get_by_role('button', name='استعادة').click()
    page.get_by_role('dialog').get_by_role('button', name='استعادة').click()
    page.goto(URL + '/')
    expect(page.locator('.balance strong')).to_contain_text('100,000')
    step('invoice archive / restore updates dashboard totals')

    page.goto(URL + '/activity')
    for action in ['إضافة عميل', 'إنشاء فاتورة', 'إضافة دفعة', 'تعديل فاتورة', 'تغيير فئة', 'أرشفة فاتورة', 'استعادة فاتورة']:
        expect(page.get_by_text(action, exact=True).first).to_be_visible()
    step('activity log lists every operation')

    for query in ['الاختبار', '01012345678', number, 'اورنج', '130000', '٩٥٠٠٠']:
        page.goto(URL + '/')
        page.get_by_label('بحث شامل').fill(query)
        page.get_by_label('بحث شامل').press('Enter')
        expect(page.locator('tbody tr').first).to_be_visible()
    page.goto(URL + '/search?status=unpaid&min=4000&max=6000')
    expect(page.locator('tbody tr', has_text='INV-')).to_have_count(1)
    step('search by name, phone, number, category, amount and status')

    page.goto(URL + '/settings')
    expect(page.get_by_text('استجابت خلال')).to_be_visible()
    expect(page.locator('.status-list dd', has_text=re.compile('^مفعّل$'))).to_have_count(5)
    with page.expect_download() as dl:
        page.get_by_role('button', name='تصدير البيانات').click()
    assert '"payments"' in Path(dl.value.path()).read_text()
    page.route('**/rpc/system_status', lambda r: r.abort())
    page.get_by_role('button', name='فحص الآن').click()
    expect(page.get_by_text('فشل الفحص')).to_be_visible()
    expect(page.get_by_text('استجابت خلال')).to_have_count(0)
    page.unroute('**/rpc/system_status')
    step('system status is truthful (success and failure); export downloads')

    page.get_by_role('button', name='كحلي').click()
    page.reload()
    expect(page.locator('html')).to_have_attribute('data-theme', 'navy')
    stored = page.evaluate('Object.keys(localStorage)')
    assert all(k == 'mohasaba-theme' or k.endswith('-auth-token') for k in stored), stored
    step('navy theme persists; browser storage holds only theme and auth session')

    pages = {'dashboard': '/', 'customers': '/customers', 'customer': None, 'new': '/new', 'invoices': '/invoices',
             'invoice': invoice_url[len(URL):], 'categories': '/categories?category=%D8%A3%D9%88%D8%B1%D9%86%D8%AC',
             'payments': '/payments', 'activity': '/activity', 'search': '/search?q=INV', 'settings': '/settings'}
    page.goto(URL + '/customers'); pages['customer'] = page.locator('.row-link').first.get_attribute('href')
    overflow_js = '''() => { const w = document.documentElement.clientWidth;
      return [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect();
        return r.width && !e.closest('.sr-only, .skip-link') && (r.left < -1 || r.right > w + 1) }).slice(0,4).map(e => e.tagName + '.' + e.className) }'''
    small_js = '''() => [...document.querySelectorAll('button, .btn, input:not([type=checkbox]), select, .tabbar a')]
      .filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.height < 35 || r.width < 35) }).map(e => e.outerHTML.slice(0,80))'''
    for theme in ['light', 'navy']:
        page.evaluate(f"localStorage.setItem('mohasaba-theme','{theme}')")
        for width in WIDTHS:
            page.set_viewport_size({'width': width, 'height': 844})
            for name, path in pages.items():
                page.goto(URL + path)
                page.wait_for_load_state('networkidle')
                bad = page.evaluate(overflow_js)
                if bad: problems.append(f'overflow {name} {width} {theme}: {bad}')
                if width < 800 and (s := page.evaluate(small_js)): problems.append(f'small target {name} {width}: {s[:3]}')
                page.screenshot(path=str(SHOTS / f'{name}-{width}-{theme}.png'), full_page=True)
    step(f'{len(pages)} pages x {len(WIDTHS)} widths x 2 themes rendered')

    for width in [360, 1440]:
        page.set_viewport_size({'width': width, 'height': 740})
        page.goto(invoice_url); page.get_by_role('button', name='تسجيل دفعة').click()
        if (bad := page.evaluate(overflow_js)): problems.append(f'overflow dialog {width}: {bad}')
        page.screenshot(path=str(SHOTS / f'dialog-{width}.png'))
        page.keyboard.press('Escape')
    page.set_viewport_size({'width': 360, 'height': 740})
    page.get_by_role('button', name='المزيد').click()
    page.screenshot(path=str(SHOTS / 'more-360.png'))
    page.get_by_role('dialog').get_by_role('button', name='تسجيل الخروج').click()
    expect(page.get_by_role('heading', name='تسجيل الدخول')).to_be_visible()
    page.screenshot(path=str(SHOTS / 'login-360.png'))
    page.goto(URL + '/payments')
    expect(page.get_by_role('heading', name='تسجيل الدخول')).to_be_visible()
    step('sign out ends the session')
    browser.close()

# failed requests produced on purpose above are expected
unexpected = [c for c in console if 'Failed to load resource' not in c]
print('\nPROBLEMS:', *(problems or ['none']), sep='\n  ')
print('UNEXPECTED JS ERRORS:', unexpected or 'none')
sys.exit(1 if problems or unexpected else 0)
