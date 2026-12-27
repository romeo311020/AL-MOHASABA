export type Category = 'ضريبي 1' | 'ضريبي 2' | 'ضريبي 3' | 'ضريبي 4' | 'حكومي 1' | 'حكومي 2' | 'أورنج'

export interface Customer {
  id: string
  name: string
  phone: string
  category: Category
  createdAt: string
  archived: boolean
}

export interface Invoice {
  id: string
  number: string
  customerId: string
  total: number
  date: string
  notes: string
}

export interface Payment {
  id: string
  invoiceId: string
  amount: number
  createdAt: string
  note: string
}

export interface ActivityEntry {
  id: string
  type: 'create' | 'payment' | 'edit' | 'archive'
  title: string
  subject: string
  details: string
  createdAt: string
}

export interface AppData {
  customers: Customer[]
  invoices: Invoice[]
  payments: Payment[]
  activities: ActivityEntry[]
}
