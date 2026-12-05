import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PageMeta } from '@/components/PageMeta';
import { MarketingNav } from '@/components/marketing/MarketingNav';
import { BRAND_NAME, SALES_EMAIL, legalPaths } from '@/lib/brand';

const FEATURES = [
  {
    icon: 'tune',
    title: 'Skill runs',
    description:
      'Map your CV against a job description. See missing keywords and get tailored bullet points you can paste.',
  },
  {
    icon: 'view_kanban',
    title: 'Application pipeline',
    description:
      'Move every role through stages from Found to Offer. One board instead of scattered spreadsheets.',
  },
  {
    icon: 'description',
    title: 'CV manager',
    description:
      'Keep a master achievement bank and export a targeted PDF resume for each application.',
  },
  {
    icon: 'record_voice_over',
    title: 'Interview prep',
    description:
      'Practice against the role you are targeting. Get feedback on pacing, clarity, and content.',
  },
  {
    icon: 'hub',
    title: 'Networking CRM',
    description:
      'Log coffee chats, referrers, and hiring managers. Reminders so follow-ups do not slip.',
  },
  {
    icon: 'verified',
    title: 'Work permit intel',
    description:
      'Filter roles that sponsor international talent against visa and permit rules that matter in Ireland.',
  },
] as const;

const TESTIMONIALS = [
  {
    quote:
      'The skill runs helped me tailor every application. I went from scattered spreadsheets to three final-round interviews in six weeks.',
    name: "Sarah O'Connor",
    role: 'Product Manager · Dublin',
  },
  {
    quote:
      'Interview prep felt like a real hiring manager. I stopped rambling and started landing callbacks within two weeks.',
    name: 'James Murphy',
    role: 'Software Engineer · Cork',
  },
  {
    quote:
      'Work permit intel alone saved me hours. I only applied to roles that actually sponsor - and got an offer.',
    name: 'Priya Nair',
    role: 'Data Analyst · Galway',
  },
] as const;

const PIPELINE_COLUMNS = [
  {
    label: 'Found',
    cards: [
      { title: 'Product Designer', company: 'Stripe', permit: true },
      { title: 'Frontend Engineer', company: 'Intercom', permit: false },
    ],
  },
  {
    label: 'Applied',
    cards: [
      { title: 'Data Analyst', company: 'HubSpot', permit: true },
      { title: 'PM, Growth', company: 'Workday', permit: true },
    ],
  },
  {
    label: 'Interview',
    cards: [{ title: 'SWE II', company: 'Microsoft', permit: true }],
  },
] as const;

const Home: React.FC = () => {
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) {
      document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const handleAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, targetId: string) => {
    e.preventDefault();
    document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <>
      <PageMeta title={`${BRAND_NAME} | Job search for Ireland`} />
      <div className="home-page text-[var(--home-ink)] font-body-md text-body-md antialiased overflow-x-hidden">
        <MarketingNav />

        <header className="home-hero relative min-h-[100svh] flex flex-col lg:flex-row pt-[calc(5rem+var(--status-banner-height,0px))]">
          <div className="w-full lg:w-[46%] flex items-center px-6 sm:px-8 lg:px-16 xl:px-24 py-16 lg:py-24">
            <div className="home-hero-copy flex flex-col items-start gap-6 max-w-xl w-full">
              <p className="home-kicker text-[13px] leading-4 text-[var(--home-muted)]">
                Built for job seekers in Ireland
              </p>
              <h1 className="font-headline-xl text-[40px] sm:text-[56px] lg:text-[64px] leading-[1.05] tracking-[-0.02em] font-medium text-[var(--home-ink)]">
                Track applications, tailor your CV, find roles that sponsor
              </h1>
              <p className="text-[18px] leading-7 text-[var(--home-secondary)] max-w-[36rem]">
                {BRAND_NAME} is a career desk for your search: pipeline, CV drafts, interview prep, and
                work-permit filters in one place.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link className="home-btn-primary" to="/get-started">
                  Start free
                </Link>
                <Link className="home-btn-secondary" to="/pricing">
                  See plans
                </Link>
              </div>
            </div>
          </div>

          <div className="w-full lg:w-[54%] relative flex items-end lg:items-center justify-center px-4 sm:px-8 lg:pr-12 pb-10 lg:py-16">
            <div className="home-preview w-full max-w-2xl" aria-hidden="true">
              <div className="home-preview-chrome">
                <div className="home-preview-dots">
                  <span />
                  <span />
                  <span />
                </div>
                <span className="home-preview-title">Pipeline</span>
                <span className="home-permit-seal" title="Sponsors work permits">
                  Permit OK
                </span>
              </div>
              <div className="home-preview-board">
                {PIPELINE_COLUMNS.map((col) => (
                  <div key={col.label} className="home-preview-col">
                    <div className="home-preview-col-label">
                      <span>{col.label}</span>
                      <span className="home-preview-count">{col.cards.length}</span>
                    </div>
                    {col.cards.map((card) => (
                      <div key={`${col.label}-${card.title}`} className="home-preview-card">
                        <div className="home-preview-card-top">
                          <p className="home-preview-job">{card.title}</p>
                          {card.permit ? (
                            <span className="home-permit-dot" title="Sponsors" />
                          ) : null}
                        </div>
                        <p className="home-preview-company">{card.company}</p>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </header>

        <section
          className="home-section px-6 sm:px-8 md:px-12 py-20 md:py-24 border-t border-[color:var(--home-hairline)]"
          id="features"
        >
          <div className="max-w-container-max mx-auto">
            <div className="max-w-2xl mb-12 md:mb-16">
              <h2 className="font-headline-xl text-[28px] md:text-[36px] leading-[1.15] font-medium tracking-[-0.02em] text-[var(--home-ink)] mb-3">
                Everything on one desk
              </h2>
              <p className="text-[16px] md:text-[18px] leading-7 text-[var(--home-secondary)]">
                Replace the spreadsheet pile with a pipeline, targeted CVs, and permit checks before you
                apply.
              </p>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
              {FEATURES.map((feature) => (
                <div key={feature.title} className="home-feature">
                  <span className="material-symbols-outlined home-feature-icon" aria-hidden>
                    {feature.icon}
                  </span>
                  <h3 className="text-[17px] leading-6 font-medium text-[var(--home-ink)] mt-4 mb-2">
                    {feature.title}
                  </h3>
                  <p className="text-[14px] leading-5 text-[var(--home-secondary)]">{feature.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="home-section px-6 sm:px-8 md:px-12 py-20 md:py-24 border-t border-[color:var(--home-hairline)]">
          <div className="max-w-container-max mx-auto">
            <div className="max-w-2xl mb-10 md:mb-12">
              <h2 className="font-headline-xl text-[28px] md:text-[36px] leading-[1.15] font-medium tracking-[-0.02em] text-[var(--home-ink)] mb-3">
                From people running a search
              </h2>
              <p className="text-[16px] md:text-[18px] leading-7 text-[var(--home-secondary)]">
                Stories from individuals using {BRAND_NAME} in Ireland.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
              {TESTIMONIALS.map((item) => (
                <article key={item.name} className="home-quote">
                  <p className="text-[15px] leading-6 text-[var(--home-secondary)] flex-grow">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                  <div className="mt-6">
                    <p className="text-[14px] leading-5 font-medium text-[var(--home-ink)]">{item.name}</p>
                    <p className="text-[13px] leading-4 text-[var(--home-muted)] mt-1">{item.role}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <footer className="w-full py-16 px-6 sm:px-8 md:px-12 border-t border-[color:var(--home-hairline)]">
          <div className="max-w-container-max mx-auto grid grid-cols-2 md:grid-cols-4 gap-10 text-left">
            <div className="col-span-2 md:col-span-1 flex flex-col gap-3">
              <div className="text-[17px] font-medium tracking-tight text-[var(--home-ink)]">{BRAND_NAME}</div>
              <p className="text-[13px] leading-5 text-[var(--home-muted)]">
                © {new Date().getFullYear()} {BRAND_NAME}.
                <br />
                All rights reserved.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <h4 className="text-[13px] leading-4 font-medium text-[var(--home-ink)]">Product</h4>
              <a
                className="home-footer-link"
                href="#features"
                onClick={(e) => handleAnchorClick(e, 'features')}
              >
                Features
              </a>
              <Link className="home-footer-link" to="/pricing">
                Pricing
              </Link>
              <Link className="home-footer-link" to="/login">
                Log in
              </Link>
            </div>
            <div className="flex flex-col gap-3">
              <h4 className="text-[13px] leading-4 font-medium text-[var(--home-ink)]">Company</h4>
              <a
                className="home-footer-link"
                href="#features"
                onClick={(e) => handleAnchorClick(e, 'features')}
              >
                About
              </a>
              <a className="home-footer-link" href={`mailto:${SALES_EMAIL}`}>
                Contact
              </a>
            </div>
            <div className="flex flex-col gap-3">
              <h4 className="text-[13px] leading-4 font-medium text-[var(--home-ink)]">Legal</h4>
              <Link className="home-footer-link" to={legalPaths.privacy}>
                Privacy
              </Link>
              <Link className="home-footer-link" to={legalPaths.terms}>
                Terms
              </Link>
              <Link className="home-footer-link" to={legalPaths.help}>
                Help
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
};

export default Home;
