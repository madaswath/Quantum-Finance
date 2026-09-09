import { CHART_COLORS } from '../utils/chartColors'
import React, { useState, useEffect } from 'react'
import { GlassCard } from '../components/GlassCard'
import { Wallet, Plus, TrendingUp, CreditCard, Landmark, Calendar } from 'lucide-react'
import { fetchAccounts, createAccount } from '../services/api'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

export const AccountsPage: React.FC = () => {
  const [accounts, setAccounts] = useState<any[]>([])
  const [showModal, setShowModal] = useState(false)
  
  // Form Fields
  const [name, setName] = useState('')
  const [balance, setBalance] = useState('')
  const [balanceAsOf, setBalanceAsOf] = useState(new Date().toISOString().split('T')[0])
  const [type, setType] = useState('bank')

  const loadAccounts = async () => {
    try {
      const data = await fetchAccounts()
      setAccounts(data.length > 0 ? data : [
        { id: '1', name: 'HDFC Salary Account', type: 'bank', balance: 450000.0, balance_as_of: '2026-08-30', currency: 'INR' },
        { id: '2', name: 'ICICI Savings Account', type: 'bank', balance: 1370500.0, balance_as_of: '2026-08-30', currency: 'INR' },
        { id: '3', name: 'Credit Card (Regalia)', type: 'credit_card', balance: -45000.0, balance_as_of: '2026-08-30', currency: 'INR' },
        { id: '4', name: 'Zerodha Trading Broker', type: 'broker', balance: 500000.0, balance_as_of: '2026-08-30', currency: 'INR' }
      ])
    } catch (e) {
      setAccounts([
        { id: '1', name: 'HDFC Salary Account', type: 'bank', balance: 450000.0, balance_as_of: '2026-08-30', currency: 'INR' },
        { id: '2', name: 'ICICI Savings Account', type: 'bank', balance: 1370500.0, balance_as_of: '2026-08-30', currency: 'INR' },
        { id: '3', name: 'Credit Card (Regalia)', type: 'credit_card', balance: -45000.0, balance_as_of: '2026-08-30', currency: 'INR' },
        { id: '4', name: 'Zerodha Trading Broker', type: 'broker', balance: 500000.0, balance_as_of: '2026-08-30', currency: 'INR' }
      ])
    }
  }

  useEffect(() => {
    loadAccounts()
  }, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createAccount({
        name,
        type,
        balance: parseFloat(balance),
        balance_as_of: balanceAsOf,
        currency: 'INR'
      })
      setShowModal(false)
      setName('')
      setBalance('')
      loadAccounts()
    } catch (err) {
      console.error(err)
    }
  }

  const cashflowData = [
    { month: 'May', Inflow: 320000, Outflow: 180000 },
    { month: 'Jun', Inflow: 340000, Outflow: 195000 },
    { month: 'Jul', Inflow: 330000, Outflow: 175000 },
    { month: 'Aug', Inflow: 350000, Outflow: 190000 }
  ]

  return (
    <div className="space-y-6">
      <GlassCard elevated className="bg-gradient-to-r from-success-muted via-brand/10 to-transparent border-success-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-success-muted border border-success-border text-success">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold pf-text">Accounts & Cash Flow Workspace</h2>
              <p className="text-xs pf-text-muted">Bank Accounts, Credit Cards, Cash, Broker balances & As-Of Date tracking</p>
            </div>
          </div>

          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-black font-bold text-xs hover:bg-emerald-400 transition-all shadow-lg"
          >
            <Plus className="w-4 h-4" />
            <span>Add Account</span>
          </button>
        </div>
      </GlassCard>

      {/* Account Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {accounts.map((acc) => (
          <GlassCard key={acc.id} className="relative overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-muted text-brand uppercase">
                {acc.type.replace('_', ' ')}
              </span>
              <Landmark className="w-4 h-4 pf-text-muted" />
            </div>
            <h3 className="text-sm font-bold pf-text mb-1 truncate">{acc.name}</h3>
            <p className={`text-xl font-extrabold font-mono mb-2 ${acc.balance >= 0 ? 'text-success' : 'text-danger'}`}>
              ₹{parseFloat(acc.balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[10px] pf-text-muted font-mono flex items-center gap-1">
              <Calendar className="w-3 h-3 text-brand" />
              As of: {acc.balance_as_of || 'Today'}
            </p>
          </GlassCard>
        ))}
      </div>

      {/* Cash Flow Recharts Audit */}
      <GlassCard>
        <h3 className="text-base font-bold pf-text mb-2">Monthly Inflow vs Outflow Audit</h3>
        <p className="text-xs pf-text-muted mb-6">Historical cashflow comparison across active accounts</p>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cashflowData}>
              <XAxis dataKey="month" stroke="#86868b" fontSize={12} />
              <YAxis stroke="#86868b" fontSize={12} />
              <Tooltip contentStyle={{ backgroundColor: '#1c1c1e', borderColor: '#333' }} />
              <Bar dataKey="Inflow" fill={CHART_COLORS.income} radius={[6, 6, 0, 0]} />
              <Bar dataKey="Outflow" fill={CHART_COLORS.expense} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </GlassCard>

      {/* Add Account Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <GlassCard elevated className="w-full max-w-md p-6 border border-border">
            <h3 className="text-base font-bold pf-text mb-4">Add Account / Wallet</h3>
            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              <div>
                <label className="block pf-text-muted mb-1">Account Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text"
                  placeholder="e.g. HDFC Salary Account, Zerodha Broker"
                />
              </div>

              <div>
                <label className="block pf-text-muted mb-1">Account Type</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#1c1c1e] border border-border-subtle pf-text font-medium"
                >
                  <option value="bank">Bank Account</option>
                  <option value="credit_card">Credit Card</option>
                  <option value="cash">Cash</option>
                  <option value="wallet">Wallet (Paytm/PhonePe)</option>
                  <option value="broker">Broker (Zerodha/Groww)</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3 font-mono">
                <div>
                  <label className="block pf-text-muted mb-1">Opening Balance (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={balance}
                    onChange={(e) => setBalance(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text"
                    placeholder="450000.00"
                  />
                </div>

                <div>
                  <label className="block pf-text-muted mb-1">Balance As Of Date</label>
                  <input
                    type="date"
                    required
                    value={balanceAsOf}
                    onChange={(e) => setBalanceAsOf(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-subtle">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl bg-surface-muted pf-text hover:bg-surface-elevated"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl pf-btn-income text-sm font-bold"
                >
                  Save Account
                </button>
              </div>
            </form>
          </GlassCard>
        </div>
      )}
    </div>
  )
}
