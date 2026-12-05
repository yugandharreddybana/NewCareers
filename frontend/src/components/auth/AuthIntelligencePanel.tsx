/**
 * Login aside - quiet pipeline preview (one moment, no marketing copy).
 */
const PIPELINE_COLUMNS = [
  {
    label: 'Found',
    cards: [{ title: 'Product Designer', company: 'Stripe', permit: true }],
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

export function AuthIntelligencePanel() {
  return (
    <aside className="login-aside relative hidden min-h-screen w-1/2 lg:flex" aria-hidden="true">
      <div className="login-aside-inner w-full">
        <div className="login-preview w-full">
          <div className="login-preview-chrome">
            <span className="login-preview-title">Pipeline</span>
            <span className="login-permit-seal">Permit OK</span>
          </div>
          <div className="login-preview-board">
            {PIPELINE_COLUMNS.map((col) => (
              <div key={col.label} className="login-preview-col">
                <div className="login-preview-col-label">
                  <span>{col.label}</span>
                  <span className="login-preview-count">{col.cards.length}</span>
                </div>
                {col.cards.map((card) => (
                  <div key={`${col.label}-${card.title}`} className="login-preview-card">
                    <div className="flex items-start justify-between gap-2">
                      <p className="login-preview-job">{card.title}</p>
                      {card.permit ? <span className="login-permit-dot" title="Sponsors" /> : null}
                    </div>
                    <p className="login-preview-company">{card.company}</p>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
