import React from 'react'
import { ArthurProposalReview, type ArthurProposal } from '../../domains/arthur'
import { ArthurSuggestedChangeCard } from './ArthurSuggestedChangeCard'
import { isLedgerStagedProposal, isParsedArthurProposal, normalizeArthurProposals } from '../../utils/arthurChat'

type Props = {
  proposals: unknown[]
  messageId: string
  onProposalSettled: (messageId: string) => void
}

export const ArthurMessageProposals: React.FC<Props> = ({ proposals, messageId, onProposalSettled }) => {
  const list = normalizeArthurProposals(proposals)
  if (list.length === 0) return null

  return (
    <>
      {list.map((raw, idx) => {
        if (isLedgerStagedProposal(raw)) {
          return (
            <ArthurProposalReview
              key={raw.proposal_id}
              proposal={raw as unknown as ArthurProposal}
              onApplied={() => onProposalSettled(messageId)}
              onDismiss={() => onProposalSettled(messageId)}
            />
          )
        }
        if (isParsedArthurProposal(raw)) {
          return (
            <ArthurSuggestedChangeCard
              key={`${raw.type}-${idx}`}
              proposal={raw}
              index={idx}
              onApplied={() => onProposalSettled(messageId)}
              onDismiss={() => onProposalSettled(messageId)}
            />
          )
        }
        return null
      })}
    </>
  )
}
