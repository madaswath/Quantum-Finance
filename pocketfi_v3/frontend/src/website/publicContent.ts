import { PUBLIC_PATHS } from '../routing/paths'

export const HOME_FAQ_TEASER = [
  {
    q: 'What is PocketFi?',
    a: 'PocketFi is a personal finance management and financial planning platform that helps you understand cash flow, budgets, goals, assets, liabilities, and long-term scenarios.',
  },
  {
    q: 'Is PocketFi free?',
    a: 'Yes. Core tracking, budgeting, and engagement features are free. Premium and Pro unlock advanced planning and Arthur AI credits.',
  },
  {
    q: 'Is my financial data secure?',
    a: 'PocketFi uses authenticated access, encrypted transport, and controlled backend access. See our Security page for details.',
  },
  {
    q: 'Can I use PocketFi on my phone?',
    a: 'Yes. Install PocketFi as a PWA from inside the app — the installed app opens at pocketfi.in/app/.',
  },
  {
    q: 'Can I cancel my subscription?',
    a: 'Yes. Manage cancellation from Settings inside the app. See our Cancellation Policy for details.',
  },
  {
    q: 'Does PocketFi provide investment advice?',
    a: 'No. PocketFi provides financial management and educational guidance — not regulated investment, tax, legal, or advisory services.',
  },
] as const

export const FAQ_SECTIONS = [
  {
    title: 'General',
    items: [
      {
        q: 'What is PocketFi?',
        a: 'PocketFi is a personal finance management, planning, and financial education platform for individuals who want a clearer picture of their money.',
      },
      {
        q: 'Who is PocketFi for?',
        a: 'Anyone who wants to track spending, organize accounts, set goals, and understand long-term financial scenarios in one workspace.',
      },
      {
        q: 'Does PocketFi work on mobile?',
        a: 'Yes. Use PocketFi in your mobile browser or install the PWA from inside the app for a focused experience at /app/.',
      },
    ],
  },
  {
    title: 'Accounts & data',
    items: [
      { q: 'What financial information can I track?', a: 'Accounts, transactions, categories, budgets, goals, portfolio holdings, liabilities, and net worth.' },
      { q: 'Can I import statements?', a: 'Yes. CSV imports are supported with plan-based limits on the Free tier.' },
      { q: 'Can I manually add transactions?', a: 'Yes. The ledger supports manual entry, categorization, and reconciliation workflows.' },
      {
        q: 'Can I delete my data?',
        a: 'Yes. Export and account deletion controls are available in Settings. See our Privacy Policy.',
        link: PUBLIC_PATHS.privacy,
        linkLabel: 'Privacy Policy',
      },
    ],
  },
  {
    title: 'Budgeting & planning',
    items: [
      { q: 'What is the 50/30/20 budget?', a: 'A framework that splits take-home income across needs (50%), wants (30%), and savings/investments (30%). PocketFi helps you track progress against it.' },
      { q: 'What is FIRE planning?', a: 'Financial Independence, Retire Early planning — estimating when invested assets could cover living expenses.' },
      { q: 'What is Monte Carlo analysis?', a: 'A probabilistic simulation that models many market outcomes to show a range of possible FIRE timelines — not a single guaranteed result.' },
      {
        q: 'Are PocketFi projections guaranteed?',
        a: 'No. Projections are scenarios based on assumptions you provide. They are not guarantees of future financial outcomes.',
      },
    ],
  },
  {
    title: 'Arthur',
    items: [
      { q: 'What is Arthur?', a: 'Arthur is PocketFi\'s AI financial planning and education assistant. It explains your data, explores scenarios, and provides educational guidance.' },
      { q: 'Can Arthur make transactions?', a: 'No. Arthur cannot move money or modify financial records without your explicit action in the product.' },
      { q: 'Does Arthur provide investment advice?', a: 'No. Arthur provides educational and informational guidance — not regulated investment advice.' },
      { q: 'How does PocketFi protect financial information when using AI?', a: 'Arthur responses are generated within application controls. Financial state changes remain under PocketFi\'s normal authorization flows.' },
    ],
  },
  {
    title: 'Subscription',
    items: [
      { q: 'What does Premium include?', a: 'Monte Carlo FIRE, unlimited accounts/goals/imports, 100 Arthur credits/month, advanced health score, and monthly review features.', link: PUBLIC_PATHS.pricing, linkLabel: 'View pricing' },
      { q: 'What does Pro include?', a: 'Everything in Premium plus 500 Arthur credits/month and AI scenario planning features.', link: PUBLIC_PATHS.pricing, linkLabel: 'View pricing' },
      { q: 'How do I cancel?', a: 'Open PocketFi → Settings → PocketFi Wealth → Subscription.', link: PUBLIC_PATHS.cancellationPolicy, linkLabel: 'Cancellation Policy' },
      { q: 'What is the refund policy?', a: 'See our Refund Policy for eligibility and timelines.', link: PUBLIC_PATHS.refundPolicy, linkLabel: 'Refund Policy' },
      {
        q: 'What happens after cancellation?',
        a: 'When you cancel at period end, Premium/Pro features remain until the paid period ends. Your data stays in your account unless you delete it.',
      },
    ],
  },
  {
    title: 'Privacy & security',
    items: [
      { q: 'Is my financial information secure?', a: 'PocketFi is designed with HTTPS, authenticated sessions, authorization checks, and server-side secret handling.', link: PUBLIC_PATHS.security, linkLabel: 'Security' },
      { q: 'How can I request deletion?', a: 'Use Settings → Profile to export or delete your account. See the Privacy Policy for details.', link: PUBLIC_PATHS.privacy, linkLabel: 'Privacy Policy' },
    ],
  },
] as const

export const TERMS_SECTIONS = [
  { heading: '1. Introduction', paragraphs: ['These Terms & Conditions govern your use of PocketFi. By creating an account or using the service, you agree to these terms.', 'PocketFi provides personal finance management and educational tools — not regulated investment, tax, legal, or financial advisory services.'] },
  { heading: '2. Definitions', paragraphs: ['"PocketFi", "we", "us" refers to the PocketFi platform.', '"User", "you" refers to the individual using PocketFi.', '"Subscription" refers to paid Premium or Pro plans billed through Razorpay.'] },
  { heading: '3. Eligibility', paragraphs: ['You must be at least 18 years old and capable of entering a binding agreement under applicable law.'] },
  { heading: '4. Account registration', paragraphs: ['You are responsible for maintaining the confidentiality of your credentials and for activity under your account.', 'Provide accurate registration information and keep your profile up to date.'] },
  { heading: '5. Use of PocketFi', paragraphs: ['Use PocketFi only for lawful personal finance management purposes.', 'Do not attempt to access other users\' data or disrupt the service.'] },
  { heading: '6. User responsibilities', paragraphs: ['You are responsible for the accuracy of financial information you enter.', 'You are responsible for decisions you make based on PocketFi outputs.'] },
  { heading: '7. Financial information', paragraphs: ['PocketFi displays and organizes information you provide or import. It does not guarantee completeness or accuracy of third-party statement data.'] },
  { heading: '8. AI features', paragraphs: ['Arthur provides AI-assisted financial planning and education. AI outputs may contain errors and must not be treated as professional advice.', 'Arthur does not autonomously execute financial transactions.'] },
  { heading: '9. Financial calculations and projections', paragraphs: ['Calculations and projections use assumptions you supply. Results are illustrative scenarios, not guarantees.'] },
  { heading: '10. Third-party services', paragraphs: ['Authentication (Clerk), payments (Razorpay), and email delivery may involve third-party processors subject to their own terms.'] },
  { heading: '11. Subscriptions and payments', paragraphs: ['Paid plans are billed in INR through Razorpay according to the plan and billing cycle selected at checkout.', 'Prices shown on pocketfi.in/pricing must match checkout amounts.'] },
  { heading: '12. Billing', paragraphs: ['Subscriptions renew according to the billing frequency selected unless cancelled before renewal.'] },
  { heading: '13. Cancellation', paragraphs: ['You may cancel according to our Cancellation Policy. Cancellation stops future renewals; access may continue until period end.'] },
  { heading: '14. Refunds', paragraphs: ['Refunds are handled according to our Refund Policy.'] },
  { heading: '15. Intellectual property', paragraphs: ['PocketFi software, branding, and content are protected. You receive a limited license to use the service for personal purposes.'] },
  { heading: '16. Acceptable use', paragraphs: ['Do not reverse engineer, scrape, or misuse the platform. Do not upload malicious content.'] },
  { heading: '17. Service availability', paragraphs: ['We strive for high availability but do not guarantee uninterrupted service. Maintenance and updates may occur.'] },
  { heading: '18. Disclaimers', paragraphs: ['PocketFi is provided "as is" to the extent permitted by law. We disclaim warranties regarding financial outcomes.'] },
  { heading: '19. Limitation of liability', paragraphs: ['To the extent permitted by law, PocketFi\'s liability is limited to amounts you paid for the service in the preceding twelve months.'] },
  { heading: '20. Privacy', paragraphs: ['Our Privacy Policy explains how we handle personal and financial information.'] },
  { heading: '21. Account termination', paragraphs: ['You may delete your account from Settings. We may suspend accounts that violate these terms.'] },
  { heading: '22. Changes to the service', paragraphs: ['We may add, modify, or remove features with reasonable notice where required.'] },
  { heading: '23. Changes to these terms', paragraphs: ['We may update these terms. Continued use after changes constitutes acceptance.'] },
  { heading: '24. Governing law', paragraphs: ['These terms are governed by the laws of India, subject to applicable consumer protections.'] },
  { heading: '25. Contact', paragraphs: ['Questions: support@pocketfi.in'] },
] as const

export const PRIVACY_SECTIONS = [
  { heading: '1. Overview', paragraphs: ['This Privacy Policy explains how PocketFi collects, uses, and protects information when you use pocketfi.in and the PocketFi application.'] },
  { heading: '2. Information we collect', paragraphs: ['We collect information you provide, information generated by your use of PocketFi, and limited technical/device data needed to operate the service.'] },
  { heading: '3. Account information', paragraphs: ['Name, email, authentication identifiers, profile preferences, and subscription status.'] },
  { heading: '4. Financial information', paragraphs: ['Accounts, transactions, categories, budgets, goals, portfolio entries, and other data you enter or import.'] },
  { heading: '5. Device and technical information', paragraphs: ['Browser type, IP address, session metadata, and diagnostic logs used for security and reliability.'] },
  { heading: '6. Usage information', paragraphs: ['Feature usage, engagement activity, and error reports to improve the product.'] },
  { heading: '7. How we use information', paragraphs: ['To provide the service, personalize insights, process subscriptions, respond to support requests, and improve PocketFi.', 'We do not sell your personal financial data to third parties.'] },
  { heading: '8. AI / Arthur data processing', paragraphs: ['Arthur uses your PocketFi context to generate educational responses. AI processing is subject to application authorization controls.'] },
  { heading: '9. Payment information', paragraphs: ['Payments are processed by Razorpay. PocketFi does not store full card credentials.'] },
  { heading: '10. Third-party processors', paragraphs: ['We use processors such as Clerk (authentication), Razorpay (payments), and email providers. They process data under contractual safeguards.'] },
  { heading: '11. Data security', paragraphs: ['We use HTTPS/TLS, access controls, and server-side secret management. No system is 100% secure; report concerns to support@pocketfi.in.'] },
  { heading: '12. Data retention', paragraphs: ['We retain data while your account is active and as needed for legal, billing, or security purposes.'] },
  { heading: '13. Data deletion', paragraphs: ['You may request account deletion from Settings. Deletion removes your profile and associated records subject to legal retention requirements.'] },
  { heading: '14. Data export', paragraphs: ['You may export your data from Settings in JSON format.'] },
  { heading: '15. Consent', paragraphs: ['Privacy toggles in Settings control optional insights and analytics preferences where applicable.'] },
  { heading: '16. User rights', paragraphs: ['You may access, correct, export, or delete your data subject to applicable law. Contact support@pocketfi.in for requests.'] },
  { heading: '17. Cookies and similar technologies', paragraphs: ['We use local storage and session mechanisms required for authentication and preferences.'] },
  { heading: '18. Children\'s privacy', paragraphs: ['PocketFi is not directed to children under 18.'] },
  { heading: '19. International data processing', paragraphs: ['Data may be processed in India and where our infrastructure or processors operate, with appropriate safeguards.'] },
  { heading: '20. Policy changes', paragraphs: ['We may update this policy. Material changes will be reflected on this page with an updated date.'] },
  { heading: '21. Contact', paragraphs: ['Privacy questions: support@pocketfi.in'] },
] as const

export const REFUND_SECTIONS = [
  { heading: '1. Overview', paragraphs: ['This Refund Policy explains when PocketFi subscription payments may be refunded.'] },
  { heading: '2. Subscription payments', paragraphs: ['Premium and Pro subscriptions are billed in INR through Razorpay according to the plan selected at checkout.'] },
  { heading: '3. Eligibility for refunds', paragraphs: ['Refunds may be considered for billing errors, duplicate charges, or failed activations reported within 7 days of payment.'] },
  { heading: '4. Duplicate payments', paragraphs: ['If you were charged twice for the same billing period, contact us with your Razorpay payment ID.'] },
  { heading: '5. Failed or cancelled transactions', paragraphs: ['If payment succeeded but your plan did not activate, contact support with your transaction reference.'] },
  { heading: '6. Refund request process', paragraphs: ['Email support@pocketfi.in with your registered email, payment ID, and description of the issue.'] },
  { heading: '7. Refund processing timeline', paragraphs: ['Approved refunds are processed to the original payment method within 5–10 business days, subject to Razorpay and bank timelines.'] },
  { heading: '8. Exceptions', paragraphs: ['Partial-period refunds for change-of-mind cancellations are generally not provided unless required by law.'] },
  { heading: '9. Contact', paragraphs: ['billing@pocketfi.in or support@pocketfi.in'] },
] as const

export const CANCELLATION_SECTIONS = [
  { heading: '1. How to cancel', paragraphs: ['Sign in to PocketFi → Settings → PocketFi Wealth → Subscription. Choose cancel at period end or immediate cancellation where supported.'] },
  { heading: '2. When cancellation takes effect', paragraphs: ['Cancel at period end stops the next renewal. Your plan remains active until the current paid period expires.'] },
  { heading: '3. Access after cancellation', paragraphs: ['After the paid period ends, Premium/Pro entitlements revert to Free tier limits. Your data remains unless you delete your account.'] },
  { heading: '4. Automatic renewal', paragraphs: ['Subscriptions renew automatically at the selected billing frequency unless cancelled before renewal.'] },
  { heading: '5. Refund treatment', paragraphs: ['Cancellation does not automatically trigger a refund. See the Refund Policy.'] },
  { heading: '6. Failed renewals', paragraphs: ['If renewal payment fails, Premium/Pro features may be suspended until payment succeeds.'] },
  { heading: '7. Reactivation', paragraphs: ['You may resubscribe anytime from Settings or the upgrade flow inside the app.'] },
  { heading: '8. Contact', paragraphs: ['Questions: support@pocketfi.in or billing@pocketfi.in'] },
] as const

export const PRODUCT_PILLARS = [
  { title: 'Track', tagline: 'Know where your money goes.', items: ['Transactions', 'Income', 'Expenses', 'Accounts', 'Categories', 'Statement imports', 'Financial history'] },
  { title: 'Budget', tagline: 'Give every rupee a purpose.', items: ['50/30/20 budgeting', 'Spending categories', 'Budget limits', 'Spending progress', 'Cash-flow awareness'] },
  { title: 'Plan', tagline: 'Turn financial goals into a plan.', items: ['Financial goals', 'Savings targets', 'Debt planning', 'FIRE scenarios', 'Long-term projections'] },
  { title: 'Understand', tagline: 'Know how your wealth is changing.', items: ['Net worth', 'Assets', 'Liabilities', 'Portfolio', 'Wealth trends'] },
  { title: 'Learn', tagline: 'Build better financial habits.', items: ['Financial education', 'Daily Money Quest', 'Weekly Money Date', 'Learning content', 'Financial insights'] },
] as const

export const HOW_IT_WORKS_STEPS = [
  { step: '01', title: 'Create your account', body: 'Sign up with email or SSO and set your profile basics.' },
  { step: '02', title: 'Add or import your financial information', body: 'Connect accounts manually or import CSV statements.' },
  { step: '03', title: 'Organize your money', body: 'Categorize transactions and set budget limits.' },
  { step: '04', title: 'Set goals and build your plan', body: 'Define savings targets and explore FIRE scenarios.' },
  { step: '05', title: 'Understand and improve over time', body: 'Review health scores, insights, and learning quests.' },
] as const

export const FEATURE_GROUPS = [
  { id: 'overview', title: 'Financial Overview', items: ['Net worth', 'Assets', 'Liabilities', 'Financial health', 'Cash flow', 'Wealth trends'] },
  { id: 'money', title: 'Money Management', items: ['Ledger', 'Transactions', 'Categories', 'Accounts', 'Income', 'Expenses', 'Imports'] },
  { id: 'budget', title: 'Budgeting', items: ['50/30/20 framework', 'Category budgets', 'Spending limits', 'Budget progress', 'Spending analysis'] },
  { id: 'planning', title: 'Goals & Planning', items: ['Financial goals', 'Savings targets', 'FIRE planning', 'Monte Carlo scenarios', 'Investment allocation', 'Long-term projections'] },
  { id: 'wealth', title: 'Wealth', items: ['Portfolio tracking', 'Asset allocation', 'Debt tracking', 'Net worth evolution'] },
  { id: 'intelligence', title: 'Intelligence & Learning', items: ['Arthur AI', 'AI financial explanations', 'Financial insights', 'Learning Center', 'Daily Money Quest', 'Weekly Money Date'] },
] as const
