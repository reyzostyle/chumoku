import { ArrowLeftOutlineIcon as ArrowLeft } from '@solar-icons/react';
import { SUPPORT_EMAIL } from '../lib/brand';
import { SITE_HOST } from '../lib/brand';

const UPDATED = 'December 17, 2026';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="text-white font-semibold text-lg mb-3">{title}</h2>
      <div className="text-gray-300 text-sm leading-relaxed space-y-3">{children}</div>
    </section>
  );
}

export function PrivacyPolicy() {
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
          <h1 className="text-white font-bold text-2xl sm:text-3xl mb-2 text-balance">Privacy Policy</h1>
          <p className="text-gray-500 text-sm mb-8">Last updated: {UPDATED}</p>

          <Section title="Who we are">
            <p>
              Chumoku ("Chumoku", "we", "us") is a service operated by Chumoku Media that shows
              public social media accounts in one table. This policy
              explains what data we collect, how we use it, and the choices you have. It applies to the
              website at <span className="text-white">{SITE_HOST}</span>, the Chumoku application, and the
              Chumoku extension for Google Chrome.
            </p>
          </Section>

          <Section title="Information we collect">
            <p>We collect the following categories of data:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <span className="text-white">Account data</span> — your email address and authentication
                details, used to create and secure your account.
              </li>
              <li>
                <span className="text-white">What you add</span> — your tables, the accounts in them and
                your chat, which you can clear at any time.
              </li>
              <li>
                <span className="text-white">Public data about tracked accounts</span> — name, picture
                link, follower count and recent public posts with their public counts. Readings of the same
                public account are shared between everyone who tracks it; who tracks it is never shown.
              </li>
              <li>
                <span className="text-white">YouTube data</span> — if you connected your YouTube account,
                we access read-only data through the YouTube Data API (see the section below).
              </li>
              <li>
                <span className="text-white">Usage data</span> — basic logs needed to operate the service,
                prevent abuse, and enforce plan limits.
              </li>
              <li>
                <span className="text-white">Payment data</span> — billing is handled by Stripe. We do not
                store your full card details on our servers.
              </li>
            </ul>
          </Section>

          <Section title="Google / YouTube user data">
            <p>
              Tracking accounts does not use this. An earlier version of Chumoku, and Chumoku apps that
              offer it, can connect your YouTube account. In that case Chumoku requests the
              <span className="text-white"> https://www.googleapis.com/auth/youtube.readonly </span>
              scope. This is a read-only scope. We use it solely to read your own channel and video
              information (such as your videos, titles, descriptions, and public performance metrics) in
              order to generate the analysis, recommendations, and insights that are the core function of
              Chumoku.
            </p>
            <p>We do <span className="text-white">not</span> use this access to modify, upload, or delete any content on your channel.</p>
          </Section>

          <Section title="Limited Use disclosure">
            <p>
              Chumoku's use and transfer of information received from Google APIs adheres to the{' '}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noreferrer"
                className="text-[var(--accent)] hover:underline"
              >
                Google API Services User Data Policy
              </a>
              , including the Limited Use requirements. Specifically:
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>We only use Google user data to provide and improve the user-facing features described above.</li>
              <li>We do not transfer or sell Google user data to third parties, ad networks, data brokers, or any other resellers.</li>
              <li>We do not use Google user data for serving advertisements.</li>
              <li>We do not allow humans to read your Google user data unless you give explicit consent, it is necessary for security or to comply with applicable law, or the data is aggregated and anonymized.</li>
            </ul>
          </Section>

          <Section title="How we use your data">
            <ul className="list-disc pl-5 space-y-1.5">
              <li>To show your tables and answer your questions.</li>
              <li>To operate your account, apply usage limits, and prevent abuse.</li>
              <li>To process payments and manage subscriptions through Stripe.</li>
              <li>To communicate with you about your account and the service.</li>
            </ul>
            <p>
              When you ask a question, the numbers and posts in your tables, the last messages of your chat
              and the public video it is about are sent to our AI processing provider (Google Gemini) to write the answer. These
              providers process the data on our behalf.
            </p>
          </Section>

          <Section title="Data sharing">
            <p>
              We do not sell your personal data. We share data only with service providers who help us
              operate Chumoku — currently Supabase (database and authentication), Vercel (hosting), Stripe
              (payments), Monid (reading public accounts), images.weserv.nl (resizing their pictures),
              Microsoft Clarity (how the site is used) and our AI processing providers — and only to the extent needed to provide the
              service, or where required by law.
            </p>
          </Section>

          <Section title="Claude and other MCP clients">
            <p>
              If you create a personal link in Settings, whoever holds it can read your tables and
              change which accounts are in them. We store only a one-way hash of it. You can turn it off or replace it at any
              time. What an MCP client does with the answers is covered by that client's own policy.
            </p>
          </Section>

          {/* Written for the Chrome Web Store review as much as for users: the
              store checks that what a listing's permissions can do is stated
              here, and that the extension's data use matches it. Keep in step
              with extension/manifest.json and extension/README.md. */}
          <Section title="Chrome extension">
            <p>
              The Chumoku extension adds Analyze and Steal buttons to YouTube Shorts and opens Chumoku in
              Chrome's side panel. It is designed to collect as little as possible:
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                It runs on youtube.com only to place its buttons. It does not read your watch history,
                your comments, your YouTube account or any other page content.
              </li>
              <li>
                When you press Analyze or Steal, or use its right-click menu or keyboard shortcut, it reads
                the address of the Short you chose and sends that public video link to Chumoku, the same
                as pasting the link into the app. Nothing is sent until you press something.
              </li>
              <li>
                It keeps the last Short you pressed in Chrome's session storage so the side panel can
                pick it up. That storage stays in your browser and is cleared when Chrome closes.
              </li>
              <li>
                The side panel shows the Chumoku website, signed in with your existing Chumoku session.
                The extension itself stores no passwords, tokens or account details.
              </li>
              <li>
                It contains no analytics, advertising or tracking code, and it does not sell or share any
                data. Results you create are saved to your Chumoku account and handled as described in
                the rest of this policy.
              </li>
            </ul>
            <p>You can remove the extension at any time from Chrome's extensions page.</p>
          </Section>

          <Section title="Data retention and deletion">
            <p>
              We retain your data for as long as your account is active. If you connected YouTube, you can
              revoke Chumoku's access from your{' '}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noreferrer"
                className="text-[var(--accent)] hover:underline"
              >
                Google Account permissions
              </a>
              . You can delete your account, with your tables and chat, in Settings. Public readings of
              tracked accounts are not tied to you and stay. If your own public account is tracked here and
              you want it removed, write to us.
            </p>
          </Section>

          <Section title="Security">
            <p>
              We use industry-standard measures to protect your data, including encryption in transit and
              access controls. No method of transmission or storage is 100% secure, but we work to protect
              your information and limit access to it.
            </p>
          </Section>

          <Section title="Children">
            <p>Chumoku is not directed to children under 13, and we do not knowingly collect their data.</p>
          </Section>

          <Section title="Changes to this policy">
            <p>
              We may update this policy from time to time. When we do, we will revise the "Last updated"
              date above. Continued use of Chumoku after changes take effect constitutes acceptance of the
              updated policy.
            </p>
          </Section>

          <Section title="Contact">
            <p>
              If you have any questions about this Privacy Policy or your data, contact us at{' '}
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
