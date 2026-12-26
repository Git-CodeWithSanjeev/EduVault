import NextLink from 'next/link';

function Link({ to, ...props }) {
  return <NextLink href={to} {...props} />;
}

const INFO_PAGES = {
  '/about': {
    eyebrow: 'ABOUT EDUVAULT',
    title: 'Open Education for Everyone',
    intro: 'EduVault is a free open educational resource library dedicated to making quality learning materials universally accessible.',
    content: (
      <>
        <h3>Our Mission</h3>
        <p>
          EduVault bridges the educational divide by curating verified open textbooks, NCERT school curriculum materials, OpenStax peer-reviewed college textbooks, and curated multi-lesson video masterclasses from verified educators.
        </p>
        <h3>Open Licensing &amp; Integrity</h3>
        <p>
          Every resource indexed on EduVault is hosted legally in accordance with open-access licenses (including Creative Commons, Public Domain, and NCERT official open publishing terms). We never charge fees, display ads, or paywall any public educational content.
        </p>
        <h3>Core Features</h3>
        <ul>
          <li><strong>Integrated PDF Reader:</strong> Read books and chapters directly in browser without downloading heavy files.</li>
          <li><strong>Curated Video Masterclasses:</strong> Structured playlists for school classes 1–12, engineering, web development, and quantitative aptitude.</li>
          <li><strong>Personal Library:</strong> Save and organize your textbooks, lessons, and reading lists seamlessly across sessions.</li>
        </ul>
      </>
    ),
  },
  '/privacy': {
    eyebrow: 'LEGAL & TRUST',
    title: 'Privacy Policy',
    intro: 'Your privacy is paramount. We believe in minimal data collection and maximum learner autonomy.',
    content: (
      <>
        <h3>Information We Collect</h3>
        <p>
          If you create an account, EduVault stores your name, email address, password hash or Google sign-in identifier, avatar, bio, grade, saved library items, and reading progress. Session tokens are stored in your browser localStorage. Search history and theme preference may also be stored locally on your device.
        </p>
        <h3>Services We Use</h3>
        <p>
          Account data is stored in MongoDB. One-time verification codes and reading progress may be stored in Redis. Verification emails are sent through SMTP. Google Sign-In is used only to authenticate you. PDF files may be delivered from Cloudflare R2 or proxied from the original publisher.
        </p>
        <h3>Data Usage &amp; Protection</h3>
        <p>
          EduVault does not sell personal data or use third-party advertising trackers. We use account data to sign you in, sync your library, and send verification or password-reset emails.
        </p>
        <h3>Your Rights</h3>
        <p>
          You can update your profile, clear local search history, and delete your account from the profile page. Deleting an account removes the MongoDB user record and attempts to clear related Redis progress and OTP keys.
        </p>
      </>
    ),
  },
  '/terms': {
    eyebrow: 'LEGAL & TERMS',
    title: 'Terms of Service',
    intro: 'Guidelines and conditions governing the use of EduVault open resources.',
    content: (
      <>
        <h3>Acceptable Educational Use</h3>
        <p>
          EduVault materials are provided freely for personal study, academic research, classroom teaching, and self-directed learning.
        </p>
        <h3>Intellectual Property</h3>
        <p>
          All textbooks and videos remain the intellectual property of their respective authors and publishers (e.g., NCERT, OpenStax, Rice University, individual YouTube content creators). Users must respect the open-access licenses under which each resource is distributed.
        </p>
        <h3>Takedown &amp; Infringement Policy</h3>
        <p>
          If you believe any content infringes upon your copyright, please visit our <Link to="/copyright">Copyright &amp; Takedown page</Link> to submit a report for immediate review.
        </p>
      </>
    ),
  },
  '/disclaimer': {
    eyebrow: 'LEGAL & TRUST',
    title: 'Disclaimer',
    intro: 'EduVault indexes open educational resources and does not replace official publishers, schools, or exam authorities.',
    content: (
      <>
        <h3>Educational Use Only</h3>
        <p>
          Materials on EduVault are provided for personal study, teaching, and academic reference. Always confirm syllabus details, editions, and exam rules with the official publisher or institution.
        </p>
        <h3>Third-Party Content</h3>
        <p>
          Textbooks, PDFs, and videos remain the property of their authors and publishers, including NCERT, OpenStax, Open Library, Internet Archive, and independent educators. EduVault does not claim ownership of those works.
        </p>
        <h3>Availability &amp; Accuracy</h3>
        <p>
          Links, chapter files, and video playlists can change or become unavailable. We work to keep the catalog accurate, but we cannot guarantee that every file, page count, or external page will remain online.
        </p>
        <h3>No Professional Advice</h3>
        <p>
          EduVault is not a school, university, or examination board. Nothing on this site is legal, medical, financial, or admissions advice.
        </p>
      </>
    ),
  },
  '/contact': {
    eyebrow: 'GET IN TOUCH',
    title: 'Contact EduVault',
    intro: 'Have a question, feedback, or open resource suggestion? We would love to hear from you.',
    content: (
      <>
        <h3>Support &amp; Inquiries</h3>
        <p>
          For general platform questions, textbook corrections, or feedback, reach out to our team at:
          <br />
          <strong>support@eduvault.org</strong>
        </p>
        <h3>Educator Contributions</h3>
        <p>
          Are you an educator or content creator wishing to index your open playlist or textbook on EduVault?
          Visit our <Link to="/contribute">Contribute page</Link> or email <strong>collaborate@eduvault.org</strong>.
        </p>
      </>
    ),
  },
};

export function StaticInfoPage({ page = '/about' }) {
  const info = INFO_PAGES[page] || INFO_PAGES['/about'];

  return (
    <section className="page u-06aafbc">
      <p className="eyebrow">{info.eyebrow}</p>
      <h1 className="u-7a993fd">
        {info.title}
      </h1>
      <p className="intro u-bea0092">
        {info.intro}
      </p>

      <div className="u-06ac670">
        {info.content}
      </div>

      <div className="u-49fcd85">
        <Link to="/" className="back">
          ← Back to EduVault Home
        </Link>
      </div>
    </section>
  );
}

export default StaticInfoPage;
