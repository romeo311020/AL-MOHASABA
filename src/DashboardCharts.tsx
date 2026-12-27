import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { money } from './data/finance'

interface DashboardChartsProps {
  chartData: { month: string; amount: number }[]
  statusTotals: { name: string; value: number; color: string }[]
  invoiceCount: number
}

export default function DashboardCharts({ chartData, statusTotals, invoiceCount }: DashboardChartsProps) {
  return <div className="dashboard-grid">
    <section className="panel chart-panel">
      <div className="panel-heading"><div><h2>حركة التحصيل</h2><p>نظرة عامة على الدفعات خلال العام</p></div><span className="chart-period">هذا العام</span></div>
      <div className="chart-legend"><i/>المبالغ المحصلة</div>
      <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{top:12,right:4,left:-20,bottom:0}}>
        <defs><linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4385f5" stopOpacity={0.19}/><stop offset="95%" stopColor="#4385f5" stopOpacity={0}/></linearGradient></defs>
        <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--line)"/>
        <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fill:'var(--muted)',fontSize:12}} tickMargin={12}/>
        <YAxis axisLine={false} tickLine={false} tick={{fill:'var(--muted)',fontSize:11}} tickFormatter={value => `${value/1000}k`}/>
        <Tooltip formatter={value => [money(Number(value)), 'المحصل']} contentStyle={{background:'var(--surface)',border:'1px solid var(--line)',borderRadius:10,color:'var(--text)'}}/>
        <Area type="monotone" dataKey="amount" stroke="#4385f5" strokeWidth={2.5} fill="url(#salesFill)" activeDot={{r:5}}/>
      </AreaChart></ResponsiveContainer></div>
    </section>
    <section className="panel status-panel">
      <div className="panel-heading"><div><h2>حالة الفواتير</h2><p>توزيع الفواتير حسب الدفع</p></div></div>
      {invoiceCount ? <><div className="donut-wrap"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={statusTotals} dataKey="value" nameKey="name" innerRadius={62} outerRadius={82} paddingAngle={4} stroke="none">{statusTotals.map((entry,index)=><Cell key={index} fill={entry.color}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer><div className="donut-center"><strong>{new Intl.NumberFormat('ar-EG').format(invoiceCount)}</strong><small>فاتورة</small></div></div><div className="status-legend">{statusTotals.map(status=><div key={status.name}><span><i style={{background:status.color}}/>{status.name}</span><strong>{new Intl.NumberFormat('ar-EG').format(status.value)}</strong></div>)}</div></> : <div className="empty-chart">لا توجد فواتير بعد</div>}
    </section>
  </div>
}
