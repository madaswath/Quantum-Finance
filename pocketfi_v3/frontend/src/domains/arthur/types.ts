export type ArthurProposalType = 'transaction_recategorize' | 'transaction_update'

export type ArthurProposalSnapshot = {
  transaction_id?: string
  transaction_date?: string
  amount?: number
  type?: string
  category?: string
  subcategory?: string
  merchant?: string
  description?: string
  account_id?: string | null
}

export type ArthurProposal = {
  proposal_id: string
  proposal_type: ArthurProposalType
  status: 'PROPOSED' | 'APPLIED' | 'EXPIRED'
  source?: string
  reason?: string
  transaction_id?: string
  current?: ArthurProposalSnapshot
  proposed?: ArthurProposalSnapshot
  changes?: Partial<ArthurProposalSnapshot>
  expires_at?: string | null
  expired?: boolean
}
