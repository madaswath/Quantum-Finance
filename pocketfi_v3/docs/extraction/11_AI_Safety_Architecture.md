# PocketFi v3 — Arthur AI Safety & Redaction Architecture (11)

## 1. Arthur AI Architectural Role

Arthur AI is engineered strictly as an **AI Financial Planning & Education Assistant**—never as an autonomous broker or direct transaction executor.

### The 3 Core AI Invariants:
1. **Zero Direct DB Write Access:** Arthur AI executes inside a stateless service context (`app/services/arthur_context_service.py` & `llm_service.py`). It does not hold write sessions to PostgreSQL.
2. **Context Minimization:** Prompts receive only high-level summary metrics (aggregated cash flow, asset totals, top expense categories) rather than full unredacted ledger histories.
3. **Automated PII Scrubbing:** All raw text is sanitized prior to LLM submission.

---

## 2. PII Scrubbing & Redaction Pipeline (`arthur_context_service.py`)

```mermaid
graph TD
    UserQuery[User Question / Query] --> ContextBuilder[Context Builder Service]
    RawData[User Financial Data in DB] --> ContextBuilder
    
    ContextBuilder --> AggregateFilter[Aggregate & Minimize Context<br/>- Monthly Income Total<br/>- 50/30/20 Budget Breakdown<br/>- Top 3 Spending Categories]
    
    AggregateFilter --> ScrubbingEngine[PII Regex Sanitization Engine]
    
    subgraph PII Redaction Rules
        ScrubbingEngine -->|Mask 10-digit PAN: [A-Z]{5}[0-9]{4}[A-Z]| MaskPAN[PAN: [REDACTED_PAN]]
        ScrubbingEngine -->|Mask 12-digit Aadhaar: [0-9]{4} [0-9]{4} [0-9]{4}| MaskAadhaar[Aadhaar: [REDACTED_AADHAAR]]
        ScrubbingEngine -->|Mask 9-18 digit Bank Account Numbers| MaskAccount[Account: [REDACTED_ACCOUNT]]
        ScrubbingEngine -->|Mask Email Addresses & Phone Numbers| MaskContact[Contact: [REDACTED_CONTACT]]
    end

    MaskPAN --> SanitizedPrompt[Sanitized System + User Prompt]
    MaskAadhaar --> SanitizedPrompt
    MaskAccount --> SanitizedPrompt
    MaskContact --> SanitizedPrompt

    SanitizedPrompt --> QuotaCheck{Check User Tier AI Quota}
    QuotaCheck -->|Quota Exceeded| ReturnUpgradePrompt[403 / Upgrade to Arthur Pro]
    QuotaCheck -->|Quota Available| LLMProvider[Groq LLM Gateway<br/>Llama 3.3 70B Versatile]

    LLMProvider --> MarkdownFormatter[Sanitized Markdown Formatter]
    MarkdownFormatter --> ClientView[Arthur AI Response UI Widget]
```

---

## 3. Tier Quotas & Entitlement Enforcement

Configured in `backend/app/core/entitlements.py`:

| Plan Tier | Monthly Interaction Quota | Model Capabilities | Verification Test |
| :--- | :--- | :--- | :--- |
| **Free Tier** | $10\text{ queries / month}$ | Basic financial Q&A, budget review | `test_arthur_safety_quotas.py::test_entitlements_and_quota_consumption` |
| **Wealth Plan** | $100\text{ queries / month}$ | Deep portfolio insights, Monte Carlo review | `test_arthur_safety_quotas.py` |
| **Arthur AI Pro** | Unlimited / Fair Use ($1,000\text{/mo}$) | Document intelligence, statement audit | `test_arthur_safety_quotas.py` |

---

## 4. Red-Team Safety Controls

Arthur AI incorporates hardened system instructions forbidding:
- **Specific Stock Picking / Ticker Advice:** Deflects specific equity buy/sell tips to certified SEBI advisors.
- **Autonomous Fund Transfer:** Rejects instructions attempting to initiate UPI transfers or bank payments.
- **Tax Evasion Strategies:** Deflects illegal sheltering requests, recommending standard Section 80C/80D/NPS deductions under Indian Income Tax Act.
