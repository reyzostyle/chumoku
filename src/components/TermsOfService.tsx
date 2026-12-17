import { PLANS } from '../lib/tracker';
import { ArrowLeftOutlineIcon as ArrowLeft } from '@solar-icons/react';
import { SUPPORT_EMAIL, SELLING } from '../lib/brand';

const UPDATED = 'December 17, 2026';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="text-white font-semibold text-lg mb-3">{title}</h2>
      <div className="text-gray-300 text-sm leading-relaxed space-y-3">{children}</div>
    </section>
  );
}

export function TermsOfService() {
  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(160deg, rgb(var(--surface-rgb)) 0%, rgb(var(--surface-rgb)) 100%)' }}>
      <div className="max-w-3xl mx-auto px-6 py-12">
        <a
          href="/"
          className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors mb-8"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Chumoku
        </a>

        <div
          className="rounded-2xl p-8 sm:p-10"
          style={{
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.08)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <h1 className="text-white font-bold text-2xl sm:text-3xl mb-2 text-balance">Terms of Service</h1>
          <p className="text-gray-500 text-sm mb-8">Last updated: {UPDATED}</p>

          <Section title="1. Acceptance of terms">
            <p>
              By accessing or using Chumoku ("the Service"), operated by Chumoku Media, you agree to be bound
              by these Terms of Service. If you do not agree, do not use the Service.
            </p>
          </Section>

          <Section title="2. The service">
            <p>
              Chumoku shows public information about social media accounts you choose to track, and
              answers questions about it. The numbers come from the networks through third parties and
              may be late, rounded, incomplete or missing. Chumoku is not affiliated with or endorsed by
              any of those networks. Features, limits and pricing may change, and we may add or remove
              features at our discretion.
            </p>
          </Section>

          <Section title="3. Accounts">
            <p>
              You are responsible for maintaining the confidentiality of your account credentials and for
              all activity under your account. You must provide accurate information and are responsible for
              keeping it up to date. You must be at least 13 years old to use the Service.
            </p>
          </Section>

          <Section title="4. Connecting your YouTube account">
            <p>
              Tracking does not need access to any account. If you connected your YouTube account to an
              earlier version of Chumoku, or connect it in a Chumoku app, you authorize Chumoku to access your YouTube data on a read-only basis as described in our{' '}
              <a href="/privacy" className="text-[var(--accent)] hover:underline">Privacy Policy</a>. You can
              disconnect at any time from your Google Account permissions.
            </p>
          </Section>

          <Section title="5. Acceptable use">
            <p>You agree not to:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Use the Service for any unlawful purpose or in violation of YouTube's or Google's terms.</li>
              <li>Use the Service to stalk, profile or monitor private individuals.</li>
              <li>Attempt to circumvent usage limits, security, or access controls.</li>
              <li>Reverse engineer, scrape, or resell the Service without permission.</li>
              <li>Use the Service to harass, infringe, or harm others.</li>
            </ul>
          </Section>

          <Section title="6. Payments and subscriptions">
            <p>
              {SELLING ? 'The free plan has the limits shown on the site.' : 'The tracker is currently free, within usage limits.'} Paid plans, where offered, are billed
              through Stripe. Subscriptions renew automatically until cancelled. Fees
              are non-refundable except where required by law. We may change pricing with reasonable notice;
              changes apply to subsequent billing periods.
            </p>
            {SELLING && (
            <p className="mt-3" id="fair-use">
              <span className="text-white">Fair use.</span> The Unlimited plan is unlimited within fair use, which
              is {PLANS.unlimited.accounts} tracked accounts, {PLANS.unlimited.messages} chat messages a month
              and {PLANS.unlimited.reads} account updates a day. Watched videos have their own limit,{' '}
              {PLANS.unlimited.videos} a month, shown with the plan. Almost nobody gets near these numbers. If
              you do and need more, write to us and we will work it out. Monthly allowances start again on the
              first day of each month. We may slow or stop usage that is automated, resold or abusive.
            </p>
            )}
          </Section>

          <Section title="7. Intellectual property">
            <p>
              The Service, including its software, design, and content, is owned by Chumoku Media and
              protected by applicable laws. You retain ownership of your own content and data. You grant us
              the limited rights necessary to operate the Service and provide the features you use.
            </p>
          </Section>

          <Section title="8. AI-generated output">
            <p>
              Chumoku uses AI to generate analysis and recommendations. Output is provided for informational
              purposes and may be inaccurate or incomplete. You are responsible for how you use it, and we
              make no guarantee of any particular result.
            </p>
          </Section>

          <Section title="9. Disclaimers">
            <p>
              The Service is provided "as is" and "as available" without warranties of any kind, whether
              express or implied. We do not warrant that the Service will be uninterrupted, error-free, or
              meet your specific requirements.
            </p>
          </Section>

          <Section title="10. Limitation of liability">
            <p>
              To the maximum extent permitted by law, Chumoku Media shall not be liable for any indirect,
              incidental, special, consequential, or punitive damages, or any loss of profits or data,
              arising from your use of the Service.
            </p>
          </Section>

          <Section title="11. Termination">
            <p>
              We may suspend or terminate your access if you violate these Terms or use the Service in a way
              that may cause harm. You may stop using the Service at any time.
            </p>
          </Section>

          <Section title="12. Changes to these terms">
            <p>
              We may update these Terms from time to time. When we do, we will revise the "Last updated"
              date above. Continued use after changes take effect constitutes acceptance.
            </p>
          </Section>

          <Section title="13. Contact">
            <p>
              Questions about these Terms? Contact us at{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="text-[var(--accent)] hover:underline">
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </Section>
        </div>
      </div>
    </div>
  );
}
