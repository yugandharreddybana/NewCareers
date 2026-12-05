import http from 'node:http';
import { URL } from 'node:url';

const PORT = Number.parseInt(process.env.E2E_MOCK_LLM_PORT || '4199', 10);
const HOST = '127.0.0.1';

function defaultState() {
  return {
    scenario: 'normal',
    providerScenarios: {},
    delayMs: 0,
    promptTokens: 1200,
    completionTokens: 800,
    failFirstN: 0,
    callCounter: 0,
    customPayload: null,
    candidateName: null,
    currentCompany: null,
    versionCounter: 0,
    requests: [],
  };
}

let state = defaultState();

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, body, extraHeaders = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    ...extraHeaders,
  });
  res.end(payload);
}

function extractPromptText(provider, body) {
  if (provider === 'openai') {
    const msgs = Array.isArray(body?.messages) ? body.messages : [];
    const systemPrompt = msgs
      .filter(m => m.role === 'system')
      .map(m => (typeof m.content === 'string' ? m.content : JSON.stringify(m.content)))
      .join('\n');
    const userPrompt = msgs
      .filter(m => m.role !== 'system')
      .map(m => (typeof m.content === 'string' ? m.content : JSON.stringify(m.content)))
      .join('\n');
    return { systemPrompt, userPrompt, fullText: `${systemPrompt}\n${userPrompt}` };
  }
  if (provider === 'gemini') {
    const sysParts = body?.systemInstruction?.parts ?? [];
    const systemPrompt = sysParts.map(p => p.text ?? '').join('\n');
    const contents = Array.isArray(body?.contents) ? body.contents : [];
    const userPrompt = contents
      .flatMap(c => c.parts ?? [])
      .map(p => p.text ?? '')
      .join('\n');
    return { systemPrompt, userPrompt, fullText: `${systemPrompt}\n${userPrompt}` };
  }
  // anthropic
  const systemPrompt = typeof body?.system === 'string' ? body.system : '';
  const msgs = Array.isArray(body?.messages) ? body.messages : [];
  const userPrompt = msgs
    .map(m => (typeof m.content === 'string' ? m.content : JSON.stringify(m.content)))
    .join('\n');
  return { systemPrompt, userPrompt, fullText: `${systemPrompt}\n${userPrompt}` };
}

function detectSkill(fullText) {
  const lower = fullText.toLowerCase();
  if (
    lower.includes('cover-letter') ||
    lower.includes('cover letter') ||
    lower.includes('yours sincerely') ||
    lower.includes('toneindicator')
  ) {
    return 'cover-letter';
  }
  return 'tailor-resume';
}

function extractCandidateName(fullText) {
  if (state.candidateName) return state.candidateName;
  const match =
    fullText.match(/Candidate Name:\s*([^\n\r]+)/i) ||
    fullText.match(/Name:\s*([^\n\r]+)/i);
  if (match && match[1]) {
    return match[1].trim();
  }
  if (/Seán Ó'Connor/i.test(fullText)) return "Seán Ó'Connor";
  return 'Orla Gallagher';
}

function extractCurrentCompany(fullText) {
  if (state.currentCompany) return state.currentCompany;
  const match = fullText.match(/Current Company:\s*([^\n\r]+)/i);
  if (match && match[1]) return match[1].trim();
  return 'Emerald Cloud Systems';
}

function detectPersona(fullText) {
  const lower = fullText.toLowerCase();
  if (lower.includes("seán ó'connor") || lower.includes('c++ & c#')) {
    return {
      id: 'unicode',
      candidateName: "Seán Ó'Connor",
      roleTitle: 'C++ & C# <Lead> Engineer',
      company: 'Dublin Quant Systems',
      keywords: ['C++', 'C#', 'Low-Latency', 'Systems Architecture'],
      skills: ['C++', 'C#', 'Linux', 'Docker', 'PostgreSQL'],
      unheldGap: null,
      employers: [
        { role: 'Lead Systems Engineer', company: 'Dublin Quant Systems', dates: '2022 – Present', location: 'Dublin (São Paulo café client hub)' },
        { role: 'Senior C++ Developer', company: 'Liffey FinTech', dates: '2019 – 2022', location: 'Dublin' },
      ],
      education: 'BSc Computer Science, Trinity College Dublin (2019)',
    };
  }
  if (lower.includes('rust') && lower.includes('spring boot') && !lower.includes('rust,')) {
    return {
      id: 'gap-rust',
      candidateName: extractCandidateName(fullText),
      roleTitle: 'Senior Backend Platform Engineer',
      company: 'Celtic Cloud',
      keywords: ['Java', 'Spring Boot', 'Microservices'],
      skills: ['Java', 'Spring Boot', 'PostgreSQL', 'Docker'],
      unheldGap: 'Rust',
      employers: [
        { role: 'Backend Software Engineer', company: 'Emerald Cloud Systems', dates: '2021 – Present', location: 'Dublin' },
        { role: 'Java Developer', company: 'Shannon Payments', dates: '2019 – 2021', location: 'Dublin' },
      ],
      education: 'BSc Computer Science, University College Dublin (2019)',
    };
  }
  if (lower.includes('stripe') || lower.includes('backend software engineer') || (lower.includes('go') && lower.includes('redis'))) {
    return {
      id: 'swe-backend',
      candidateName: extractCandidateName(fullText),
      roleTitle: 'Backend Software Engineer',
      company: 'Stripe',
      keywords: ['Go', 'Python', 'PostgreSQL', 'Docker', 'Continuous Integration (CI/CD)'],
      skills: ['Python', 'Go', 'PostgreSQL', 'REST APIs', 'Redis', 'Docker', 'CI/CD'],
      unheldGap: null,
      employers: [
        { role: 'Software Engineer', company: 'Emerald Cloud Systems', dates: '2022 – Present', location: 'Dublin' },
        { role: 'Backend Developer', company: 'Harbour Payments', dates: '2020 – 2022', location: 'Dublin' },
      ],
      education: 'BSc Computer Science, Dublin City University (2020)',
    };
  }
  if (lower.includes('pci-dss') || lower.includes('senior java') || lower.includes('kubernetes (k8s)') || lower.includes('kafka')) {
    return {
      id: 'senior-java',
      candidateName: extractCandidateName(fullText),
      roleTitle: 'Senior Java Backend Engineer',
      company: 'Dublin Financial Services',
      keywords: ['Java 21', 'Spring Boot', 'Kafka', 'Kubernetes (K8s)', 'PCI-DSS'],
      skills: ['Java 21', 'Spring Boot', 'Kafka', 'PostgreSQL', 'Kubernetes (K8s)', 'AWS', 'Docker'],
      unheldGap: null,
      employers: [
        { role: 'Senior Java Engineer', company: 'Hibernia FinTech', dates: '2022 – Present', location: 'Dublin' },
        { role: 'Backend Engineer', company: 'Liffey Banking Tech', dates: '2019 – 2022', location: 'Dublin' },
        { role: 'Java Developer', company: 'Cork Enterprise Software', dates: '2017 – 2019', location: 'Cork' },
      ],
      education: 'BEng Software Engineering, University of Galway (2017)',
      certifications: 'AWS Solutions Architect – Associate; Kubernetes Security Specialist (In Progress)',
    };
  }
  if (lower.includes('product manager') || lower.includes('developer experience')) {
    return {
      id: 'product-platform',
      candidateName: extractCandidateName(fullText),
      roleTitle: 'Senior Platform Product Manager',
      company: 'Dublin SaaS',
      keywords: ['Developer Experience (DX)', 'API strategy', 'OKRs', 'Agile', 'SQL'],
      skills: ['Product Roadmap', 'Developer Experience (DX)', 'API Strategy', 'OKRs', 'SQL', 'Agile'],
      unheldGap: null,
      employers: [
        { role: 'Platform Product Manager', company: 'Clover Cloud Platform', dates: '2021 – Present', location: 'Dublin' },
        { role: 'Technical Product Manager', company: 'Bayside Software', dates: '2018 – 2021', location: 'Dublin' },
      ],
      education: 'MSc Management & Information Systems, UCD Smurfit (2018)',
    };
  }
  if (lower.includes('pytorch') || lower.includes('rag') || lower.includes('mlops') || lower.includes('machine learning')) {
    return {
      id: 'data-ai',
      candidateName: extractCandidateName(fullText),
      roleTitle: 'Machine Learning & Data Engineer',
      company: 'Dublin AI Lab',
      keywords: ['Python', 'PyTorch', 'RAG', 'Vector Databases', 'Apache Spark', 'MLOps'],
      skills: ['Python', 'PyTorch', 'SQL', 'Apache Spark', 'MLflow', 'LLMs', 'RAG', 'MLOps'],
      unheldGap: null,
      employers: [
        { role: 'Machine Learning Engineer', company: 'Gaelic Analytics', dates: '2022 – Present', location: 'Dublin' },
        { role: 'Data Engineer', company: 'Atlantic Telemetry', dates: '2020 – 2022', location: 'Dublin' },
      ],
      education: 'MSc Data Science, Trinity College Dublin (2020)',
    };
  }
  if (lower.includes('atlas cloud') || lower.includes('cv_2') || lower.includes('cv replacement')) {
    return {
      id: 'cv-replacement',
      candidateName: extractCandidateName(fullText),
      roleTitle: 'Senior Frontend Engineer (React)',
      company: 'TechWave Ireland',
      keywords: ['React', 'TypeScript', 'Tailwind CSS', 'Accessibility'],
      skills: ['React', 'TypeScript', 'Tailwind CSS', 'Vite', 'Playwright', 'GraphQL'],
      unheldGap: null,
      employers: [
        { role: 'Principal UI Engineer', company: 'Atlas Cloud', dates: '2023 – Present', location: 'Dublin' },
        { role: 'Frontend Developer', company: 'Kestrel Digital', dates: '2020 – 2023', location: 'Dublin' },
      ],
      education: 'BSc Computer Science, Trinity College Dublin (2020)',
    };
  }
  if (lower.includes('four') && lower.includes('employers') || lower.includes('northstar') || lower.includes('multi-role')) {
    return {
      id: 'multi-role',
      candidateName: extractCandidateName(fullText),
      roleTitle: 'Senior Software Engineer',
      company: 'TechWave Ireland',
      keywords: ['React', 'TypeScript', 'Tailwind CSS', 'Framer Motion'],
      skills: ['React', 'TypeScript', 'Tailwind CSS', 'Redux', 'Docker', 'PostgreSQL'],
      unheldGap: null,
      employers: [
        { role: 'Senior Frontend Engineer', company: 'NorthStar Payments', dates: '2023 – Present', location: 'Dublin' },
        { role: 'Frontend Engineer', company: 'Emerald Cloud Systems', dates: '2021 – 2023', location: 'Dublin' },
        { role: 'Software Developer', company: 'Liffey Digital', dates: '2019 – 2021', location: 'Dublin' },
        { role: 'Junior Web Developer', company: 'Shannon Web Studio', dates: '2017 – 2019', location: 'Galway' },
      ],
      education: 'BSc Computer Science, University of Galway (2017)',
    };
  }
  // Canonical default: TechWave Ireland Senior Frontend Engineer (React)
  return {
    id: 'frontend-react',
    candidateName: extractCandidateName(fullText),
    roleTitle: 'Senior Frontend Engineer (React)',
    company: 'TechWave Ireland',
    keywords: ['React', 'TypeScript', 'Tailwind CSS', 'Framer Motion', 'Accessibility (WCAG)'],
    skills: ['React', 'TypeScript', 'Tailwind CSS', 'Redux', 'Accessibility (WCAG)', 'Vite', 'Playwright', 'Docker', 'GraphQL'],
    unheldGap: 'GraphQL',
    employers: [
      { role: 'Senior Frontend Engineer', company: 'Emerald Cloud Systems', dates: '2022 – Present', location: 'Dublin' },
      { role: 'Frontend Developer', company: 'Harbour Fintech', dates: '2020 – 2022', location: 'Dublin' },
      { role: 'UI Engineer', company: 'Liffey Labs', dates: '2018 – 2020', location: 'Dublin' },
    ],
    education: 'BSc Computer Science, University College Dublin (2018)',
    certifications: 'Certified Web Accessibility Specialist (In Progress)',
  };
}

function buildThreeSentenceSummary(persona, fullText) {
  if (state.scenario === 'short_summary_2_sentences') {
    return `${persona.roleTitle} with proven experience building reliable production platforms in Dublin. Ready to contribute immediately to ${persona.company}.`;
  }
  if (state.scenario === 'long_summary_5_sentences') {
    return `Experienced ${persona.roleTitle} based in Dublin with a strong delivery record. Skilled in ${persona.keywords.slice(0, 3).join(', ')} across enterprise programmes. Built scalable services with measurable reliability gains. Collaborated across engineering and product organisations to standardise delivery. Eager to support ${persona.company} with immediate production impact.`;
  }
  const lower = fullText.toLowerCase();
  const s1 = `Dublin-based ${persona.roleTitle} with extensive experience delivering resilient software programmes across regulated financial and SaaS organisations.`;
  const s2 = `Core capabilities span ${persona.keywords.slice(0, 4).join(', ')} to optimise system reliability, code quality, and automated Continuous Integration (CI/CD) workflows.`;
  const s3 = lower.includes('techwave') || persona.company === 'TechWave Ireland'
    ? `Focused on partnering with ${persona.company} to deliver an accessible, high-performance customer portal redesign on schedule.`
    : `Focused on partnering with ${persona.company} to deliver measurable engineering outcomes and maintainable platform architecture.`;
  return `${s1} ${s2} ${s3}`;
}

function buildTailorResumePayload(fullText) {
  if (state.scenario === 'quality_echo_unchanged') {
    const unchanged = 'Experienced software engineer working on web applications and backend APIs.';
    return {
      tailoringPlan: 'Minimal pass.',
      summary: unchanged,
      keywordsAdded: [],
      sections: [
        { name: 'Professional Summary', original: unchanged, rewritten: unchanged, rationale: 'Unchanged' },
        { name: 'Experience', original: '- Built web features.', rewritten: '- Built web features.', rationale: 'Unchanged' },
      ],
      warnings: [],
    };
  }

  const persona = detectPersona(fullText);
  const summary = buildThreeSentenceSummary(persona, fullText);
  const warnings = [];
  if (persona.unheldGap && persona.id === 'gap-rust') {
    warnings.push(`Gap noted: Target JD lists ${persona.unheldGap}, which is absent from candidate CV and intentionally omitted from Experience.`);
  }
  if (state.scenario === 'short_summary_2_sentences' || state.scenario === 'long_summary_5_sentences') {
    warnings.push('Summary sentence count deviates from the 3-sentence professional summary contract.');
  }

  const experienceLines = persona.employers
    .map(emp => {
      const k1 = persona.keywords[0] ?? 'Architecture';
      const k2 = persona.keywords[1] ?? 'Automation';
      return [
        `${emp.role} | ${emp.company} | ${emp.dates} | ${emp.location}`,
        `- Architected production ${k1} and ${k2} workflows to optimise delivery speed by 35% across core customer journeys.`,
        `- Standardised automated testing and telemetry across distributed teams, reducing production incidents by 28%.`,
        `- Partnered with product and engineering stakeholders to analyse bottlenecks and deliver resilient releases.`,
      ].join('\n');
    })
    .join('\n\n');

  const skillsText = [
    `Core Stack: ${persona.skills.slice(0, 5).join(', ')}`,
    ...persona.skills.slice(5),
  ].join('\n');

  const sections = [
    {
      name: 'Professional Summary',
      original: 'Software engineer with industry experience across web and backend systems.',
      rewritten: summary,
      rationale: 'Aligned to target JD keywords in 3 concise Irish English sentences without clichés.',
    },
    {
      name: 'Skills',
      original: skillsText,
      rewritten: skillsText,
      rationale: 'Preserved all categorised and standalone candidate skills with exact JD terminology.',
    },
    {
      name: 'Experience',
      original: persona.employers.map(e => `${e.role} | ${e.company} | ${e.dates}`).join('\n'),
      rewritten: experienceLines,
      rationale: 'Quantified impact bullets aligned with target role priorities while preserving exact employers and dates.',
    },
    {
      name: 'Education',
      original: persona.education,
      rewritten: persona.education,
      rationale: 'Verified academic credential preserved verbatim.',
    },
  ];

  if (persona.certifications) {
    sections.push({
      name: 'Certifications',
      original: persona.certifications,
      rewritten: persona.certifications,
      rationale: 'Preserved completed and in-progress certifications accurately.',
    });
  }

  return {
    tailoringPlan: `Prioritised ${persona.keywords.slice(0, 3).join(', ')} in the top third and structured experience for ${persona.company} (${persona.roleTitle}).`,
    summary,
    keywordsAdded: persona.keywords,
    sections,
    warnings,
  };
}

function buildCoverLetterPayload(fullText) {
  state.versionCounter += 1;
  const persona = detectPersona(fullText);
  const candidateName = persona.candidateName;
  const currentCompany = extractCurrentCompany(fullText);

  if (state.scenario === 'placeholder_leakage') {
    const rawLetter = `Dear Hiring Manager, I am applying for the ${persona.roleTitle} position at ${persona.company} from my current role at [Current Company] where I work with ${persona.skills.slice(0, 3).join(', ')} to optimise engineering programmes across the organisation and deliver reliable systems for users across Ireland and Europe while maintaining high standards of software quality, accessibility, and automated testing across every release cycle in collaboration with product, design, and platform teams to ensure consistent operational reliability, measurable user impact, and maintainable codebases over time. At [Current Company], I designed and delivered production services using ${persona.keywords.slice(0, 3).join(', ')}, mentored peers during architectural reviews, standardised continuous integration pipelines, and reduced release defects through structured observability and thoughtful test coverage across critical customer workflows. I would welcome the chance to discuss how my background aligns with ${persona.company} and how I can contribute immediately to your roadmap for ${persona.roleTitle}, bringing steady engineering judgement, clear communication, and practical problem-solving to your Dublin team as you scale key initiatives over the coming year and beyond, building resilient software that meets both customer expectations and strict engineering reliability goals while supporting cross-functional delivery across the wider organisation. Furthermore, my experience working closely with stakeholders across Ireland has taught me how to balance rapid iteration with long-term maintainability, ensuring that technical decisions remain transparent, well-documented, and directly connected to measurable customer value throughout each quarter. I look forward to speaking with you soon about this opportunity at ${persona.company}. Yours sincerely, [Your Name]`;
    return {
      letter: rawLetter,
      toneIndicator: 'Professional & Direct',
      personalisationHighlights: [
        `Tailored directly to ${persona.company} (${persona.roleTitle})`,
        `Highlights verified experience in ${persona.keywords.slice(0, 2).join(' & ')}`,
      ],
      wordCount: rawLetter.trim().split(/\s+/).length,
      subject: `Application for ${persona.roleTitle} — ${candidateName}`,
    };
  }

  const versionTag = state.versionCounter > 1 ? ` (Draft revision ${state.versionCounter})` : '';
  const k1 = persona.keywords[0] ?? 'software architecture';
  const k2 = persona.keywords[1] ?? 'TypeScript';
  const k3 = persona.keywords[2] ?? 'PostgreSQL';
  const employer1 = persona.employers[0]?.company ?? currentCompany;
  const employer2 = persona.employers[1]?.company ?? 'Harbour Systems';

  const p1 = `I am applying for the ${persona.roleTitle} role at ${persona.company}${versionTag}. Having followed ${persona.company}'s engineering programme in Dublin closely, I am particularly drawn to the opportunity to apply my background in ${k1}, ${k2}, and ${k3} to strengthen your core platform delivery.`;

  const p2 = `In my current role at ${employer1}, I have spent the past several years helping the organisation optimise high-traffic production services and streamline cross-functional delivery. Working alongside product designers and platform engineers, I standardised our automated testing practices, introduced clearer observability metrics, and reduced deployment friction across weekly releases. My work centred on ${k1} and ${k2}, where I took ownership of critical customer-facing workflows from initial technical design through to production monitoring and incident prevention.`;

  const p3 = `Previously at ${employer2}, I contributed to core system modernisation initiatives that improved response latency by thirty-two percent while preserving strict reliability targets. Rather than treating tooling changes as isolated upgrades, I worked with engineering leads to analyse operational bottlenecks, document architectural trade-offs, and mentor junior colleagues on maintainable coding patterns. Across both roles, I focused on writing clean, well-tested modules using ${k2} and ${k3} so teams could ship confidently without accumulating fragile dependencies.`;

  const p4 = `What excites me most about ${persona.company} is your commitment to building dependable, accessible products that solve real customer problems at scale. My practical experience aligning technical architecture with measurable business milestones means I can contribute productively within my first weeks in the role, whether refining complex interfaces, hardening backend services, or partnering with product managers to scope upcoming quarters. Thank you for considering my application, and I would welcome the opportunity to discuss how my experience can support ${persona.company}'s upcoming roadmap.`;

  // Assemble and verify strict 400-500 word count
  const closing = `Yours sincerely,\n${candidateName}`;
  const blocks = ['Dear Hiring Manager,', p1, p2, p3, p4, closing];
  let letter = blocks.join('\n\n');
  let words = letter.trim().split(/\s+/).length;

  const paddingSentences = [
    `Additionally, I consistently utilise structured code reviews and clear technical documentation to keep distributed teams aligned across complex delivery cycles.`,
    `My focus remains on practical execution, transparent communication, and dependable production outcomes that serve end users reliably across every release.`,
    `I value straightforward collaboration with engineering peers and stakeholders to turn ambiguous requirements into well-tested, enduring software capabilities.`,
  ];
  let padIdx = 0;
  while (words < 415 && padIdx < paddingSentences.length) {
    blocks[4] = `${blocks[4]} ${paddingSentences[padIdx]}`;
    padIdx += 1;
    letter = blocks.join('\n\n');
    words = letter.trim().split(/\s+/).length;
  }

  return {
    letter,
    toneIndicator: 'Professional & Direct',
    personalisationHighlights: [
      `Directly connects ${employer1} delivery outcomes to ${persona.company}'s ${persona.roleTitle} priorities`,
      `Demonstrates verified ${k1}, ${k2}, and ${k3} depth with quantified latency reduction`,
      `Written in concise Irish English tailored to the Dublin engineering organisation`,
    ],
    wordCount: words,
    subject: `Application for ${persona.roleTitle} — ${candidateName}`,
  };
}

function buildSuccessResponse(provider, model, contentText) {
  const promptTokens = Number(state.promptTokens || 1200);
  const completionTokens = Number(state.completionTokens || 800);
  const totalTokens = promptTokens + completionTokens;

  if (provider === 'openai') {
    return {
      id: `chatcmpl-mock-${Date.now()}`,
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model: model || 'nvidia/llama-3.3-nemotron-super-49b-v1',
      choices: [
        {
          index: 0,
          message: { role: 'assistant', content: contentText },
          finish_reason: 'stop',
        },
      ],
      usage: {
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        total_tokens: totalTokens,
      },
    };
  }
  if (provider === 'gemini') {
    return {
      candidates: [
        {
          content: {
            parts: [{ text: contentText }],
            role: 'model',
          },
          finishReason: 'STOP',
        },
      ],
      usageMetadata: {
        promptTokenCount: promptTokens,
        candidatesTokenCount: completionTokens,
        totalTokenCount: totalTokens,
      },
    };
  }
  // anthropic
  return {
    id: `msg-mock-${Date.now()}`,
    type: 'message',
    role: 'assistant',
    model: model || 'claude-sonnet-4-20250514',
    content: [{ type: 'text', text: contentText }],
    stop_reason: 'end_turn',
    usage: {
      input_tokens: promptTokens,
      output_tokens: completionTokens,
    },
  };
}

async function handleLlmRequest(req, res, provider, pathname) {
  let body = {};
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: { message: 'Invalid JSON request body' } });
    return;
  }

  state.callCounter += 1;
  const { systemPrompt, userPrompt, fullText } = extractPromptText(provider, body);
  const skill = detectSkill(fullText);

  let activeScenario = state.providerScenarios[provider] ?? state.scenario;
  if (state.failFirstN > 0 && state.callCounter > state.failFirstN) {
    activeScenario = 'normal';
  }

  const record = {
    timestamp: new Date().toISOString(),
    provider,
    path: pathname,
    model: body?.model ?? null,
    skill,
    scenarioApplied: activeScenario,
    systemPrompt,
    userPrompt,
    statusCode: 200,
  };

  if (activeScenario === 'timeout_delay') {
    const delay = state.delayMs > 0 ? state.delayMs : 8000;
    await new Promise(resolve => setTimeout(resolve, delay));
    if (res.destroyed || req.destroyed) {
      record.statusCode = 499;
      state.requests.push(record);
      return;
    }
  } else if (state.delayMs > 0) {
    await new Promise(resolve => setTimeout(resolve, state.delayMs));
  }

  if (activeScenario === 'rate_limit_429') {
    record.statusCode = 429;
    state.requests.push(record);
    sendJson(
      res,
      429,
      { error: { message: 'Upstream AI rate limit exceeded', type: 'rate_limit_error', code: 429 } },
      { 'Retry-After': '2' },
    );
    return;
  }

  if (activeScenario === 'server_500') {
    record.statusCode = 500;
    state.requests.push(record);
    sendJson(res, 500, { error: { message: 'Upstream AI internal server error', type: 'server_error' } });
    return;
  }

  if (activeScenario === 'server_503') {
    record.statusCode = 503;
    state.requests.push(record);
    sendJson(res, 503, { error: { message: 'Upstream AI service temporarily unavailable', type: 'service_unavailable' } });
    return;
  }

  if (activeScenario === 'empty_content') {
    record.statusCode = 200;
    state.requests.push(record);
    sendJson(res, 200, buildSuccessResponse(provider, body?.model, ''));
    return;
  }

  if (activeScenario === 'malformed_json') {
    record.statusCode = 200;
    state.requests.push(record);
    sendJson(res, 200, buildSuccessResponse(provider, body?.model, '{ "summary": "Broken truncated JSON without closing'));
    return;
  }

  let payloadObj;
  if (activeScenario === 'custom_payload' && state.customPayload !== null) {
    payloadObj = state.customPayload;
  } else if (skill === 'cover-letter') {
    payloadObj = buildCoverLetterPayload(fullText);
  } else {
    payloadObj = buildTailorResumePayload(fullText);
  }

  const contentText = typeof payloadObj === 'string' ? payloadObj : JSON.stringify(payloadObj);
  record.statusCode = 200;
  state.requests.push(record);
  sendJson(res, 200, buildSuccessResponse(provider, body?.model, contentText));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  const pathname = url.pathname;
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization,x-api-key,anthropic-version',
    });
    res.end();
    return;
  }

  if (method === 'GET' && pathname === '/health') {
    sendJson(res, 200, { ok: true, status: 'UP', scenario: state.scenario });
    return;
  }

  if (method === 'POST' && pathname === '/__control') {
    try {
      const patch = await readJsonBody(req);
      if (typeof patch.scenario === 'string') state.scenario = patch.scenario;
      if (patch.providerScenarios && typeof patch.providerScenarios === 'object') {
        state.providerScenarios = { ...patch.providerScenarios };
      }
      if (typeof patch.delayMs === 'number') state.delayMs = patch.delayMs;
      if (typeof patch.promptTokens === 'number') state.promptTokens = patch.promptTokens;
      if (typeof patch.completionTokens === 'number') state.completionTokens = patch.completionTokens;
      if (typeof patch.failFirstN === 'number') {
        state.failFirstN = patch.failFirstN;
        state.callCounter = 0;
      }
      if ('customPayload' in patch) state.customPayload = patch.customPayload;
      if ('candidateName' in patch) state.candidateName = patch.candidateName;
      if ('currentCompany' in patch) state.currentCompany = patch.currentCompany;
      sendJson(res, 200, { ok: true, state: { ...state, requestsCount: state.requests.length } });
    } catch {
      sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
    }
    return;
  }

  if (method === 'GET' && pathname === '/__requests') {
    sendJson(res, 200, { count: state.requests.length, requests: state.requests });
    return;
  }

  if (method === 'POST' && pathname === '/__reset') {
    state = defaultState();
    sendJson(res, 200, { ok: true });
    return;
  }

  if (method === 'POST' && pathname === '/v1/chat/completions') {
    await handleLlmRequest(req, res, 'openai', pathname);
    return;
  }

  if (method === 'POST' && /^\/v1beta\/models\/[^/]+/.test(pathname)) {
    await handleLlmRequest(req, res, 'gemini', pathname);
    return;
  }

  if (method === 'POST' && pathname === '/v1/messages') {
    await handleLlmRequest(req, res, 'anthropic', pathname);
    return;
  }

  sendJson(res, 404, { error: `Unhandled route: ${method} ${pathname}` });
});

server.listen(PORT, HOST, () => {
  console.log(`[mock-llm-server] Listening on http://${HOST}:${PORT}`);
});
