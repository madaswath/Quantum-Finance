import {
  createAccount,
  createTransaction,
  saveBudget,
  updateAccount,
  updateTransaction,
} from '../services/api'
import { applyLedgerProposal, createLedgerProposal } from '../domains/arthur/api'
import type { ArthurParsedProposal } from './arthurChat'

const TX_MUTABLE_FIELDS = new Set([
  'category',
  'subcategory',
  'merchant',
  'description',
  'type',
  'amount',
  'account_id',
  'transaction_date',
])

function normalizeChanges(raw: Record<string, unknown>): Record<string, unknown> {
  const c = { ...raw }
  if (c.category_name && !c.category) c.category = c.category_name
  if (c.allocated_amount != null && c.allocated == null) c.allocated = c.allocated_amount
  return c
}

function pickTxChanges(changes: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(changes)) {
    if (TX_MUTABLE_FIELDS.has(k) && v !== undefined && v !== null && v !== '') {
      out[k] = v
    }
  }
  return out
}

function proposalKind(type: string): string {
  return (type || '').toLowerCase().replace(/-/g, '_')
}

export async function applyArthurParsedProposal(proposal: ArthurParsedProposal): Promise<void> {
  const ptype = proposalKind(proposal.type)
  const changes = normalizeChanges(proposal.changes || {})

  if (ptype === 'budget_adjustment' || ptype === 'budget_update') {
    const category = String(changes.category || '')
    const allocated = parseFloat(String(changes.allocated ?? 0))
    if (!category || Number.isNaN(allocated)) {
      throw new Error('Missing category or amount in this budget proposal.')
    }
    await saveBudget(category, allocated)
    return
  }

  if (
    ptype === 'transaction_recategorize' ||
    ptype === 'transaction_update' ||
    ptype === 'transaction_edit'
  ) {
    const txId = String(proposal.entity_id || changes.transaction_id || '')
    if (!txId) throw new Error('Missing transaction id for this update.')
    const txChanges = pickTxChanges(changes)
    delete txChanges.transaction_id

    if (Object.keys(txChanges).length === 0) {
      throw new Error('No valid transaction fields to update.')
    }

    try {
      const staged = await createLedgerProposal({
        proposal_type: ptype === 'transaction_update' || ptype === 'transaction_edit' ? 'transaction_update' : 'transaction_recategorize',
        transaction_id: txId,
        changes: txChanges,
        reason: proposal.summary || proposal.title || 'Arthur suggestion',
        source: 'arthur',
      })
      await applyLedgerProposal(staged.proposal_id)
    } catch {
      await updateTransaction(txId, txChanges)
    }
    return
  }

  if (ptype === 'transaction_create' || ptype === 'create_transaction' || ptype === 'add_transaction') {
    const amount = parseFloat(String(changes.amount ?? 0))
    const txType = String(changes.type || 'expense')
    if (!amount || Number.isNaN(amount)) {
      throw new Error('Missing amount for new transaction.')
    }
    await createTransaction({
      amount,
      type: txType,
      category: changes.category || 'General',
      subcategory: changes.subcategory || null,
      merchant: changes.merchant || null,
      description: changes.description || proposal.title || null,
      account_id: changes.account_id || null,
      transaction_date: changes.transaction_date || new Date().toISOString().slice(0, 10),
    })
    return
  }

  if (ptype === 'account_update' || ptype === 'update_account' || ptype === 'account_edit') {
    const accountId = String(proposal.entity_id || changes.account_id || changes.id || '')
    if (!accountId) throw new Error('Missing account id for this update.')
    const { account_id: _a, id: _i, transaction_id: _t, ...rest } = changes
    if (Object.keys(rest).length === 0) {
      throw new Error('No account fields to update.')
    }
    await updateAccount(accountId, rest)
    return
  }

  if (ptype === 'account_create' || ptype === 'create_account' || ptype === 'add_account') {
    const name = String(changes.name || '')
    if (!name.trim()) throw new Error('Account name is required.')
    await createAccount({
      name: name.trim(),
      type: changes.type || 'bank',
      balance: parseFloat(String(changes.balance ?? changes.opening_balance ?? 0)) || 0,
      opening_balance: parseFloat(String(changes.opening_balance ?? changes.balance ?? 0)) || 0,
      currency: changes.currency || 'INR',
      institution: changes.institution || null,
      account_number: changes.account_number || null,
    })
    return
  }

  throw new Error(`Unsupported proposal type "${proposal.type}". Ask Arthur to rephrase or apply this in Ledger or Portfolio.`)
}
