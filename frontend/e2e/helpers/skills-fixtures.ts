import { expect, type Page } from '@playwright/test';
import zlib from 'node:zlib';

export const MOCK_LLM_BASE_URL = `http://127.0.0.1:${process.env.E2E_MOCK_LLM_PORT || '4199'}`;

export interface MockLlmControlPatch {
  scenario?: string;
  providerScenarios?: Record<string, string>;
  delayMs?: number;
  promptTokens?: number;
  completionTokens?: number;
  failFirstN?: number;
  customPayload?: unknown;
  candidateName?: string | null;
  currentCompany?: string | null;
}

export async function resetMockLlm(): Promise<void> {
  const res = await fetch(`${MOCK_LLM_BASE_URL}/__reset`, { method: 'POST' });
  if (!res.ok) {
    throw new Error(`Failed to reset mock LLM server: HTTP ${res.status}`);
  }
}

export async function setMockLlmScenario(patch: MockLlmControlPatch): Promise<void> {
  const res = await fetch(`${MOCK_LLM_BASE_URL}/__control`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    throw new Error(`Failed to configure mock LLM server: HTTP ${res.status}`);
  }
}

export async function getMockLlmRequests(): Promise<{
  count: number;
  requests: Array<{
    timestamp: string;
    provider: string;
    path: string;
    model: string | null;
    skill: string;
    scenarioApplied: string;
    systemPrompt: string;
    userPrompt: string;
    statusCode: number;
  }>;
}> {
  const res = await fetch(`${MOCK_LLM_BASE_URL}/__requests`);
  if (!res.ok) {
    throw new Error(`Failed to read mock LLM requests: HTTP ${res.status}`);
  }
  return (await res.json()) as {
    count: number;
    requests: Array<{
      timestamp: string;
      provider: string;
      path: string;
      model: string | null;
      skill: string;
      scenarioApplied: string;
      systemPrompt: string;
      userPrompt: string;
      statusCode: number;
    }>;
  };
}

// ── Binary PDF & DOCX Builders (Zero External Deps) ─────────────────────────

function encodePdfTextOperand(line: string): string {
  const hasNonAscii = /[^\x20-\x7e]/.test(line);
  if (!hasNonAscii) {
    const escaped = line
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
    return `(${escaped}) Tj`;
  }
  const utf16 = Buffer.alloc(2 + line.length * 2);
  utf16[0] = 0xfe;
  utf16[1] = 0xff;
  for (let i = 0; i < line.length; i += 1) {
    const code = line.charCodeAt(i);
    utf16[2 + i * 2] = (code >> 8) & 0xff;
    utf16[2 + i * 2 + 1] = code & 0xff;
  }
  return `<${utf16.toString('hex').toUpperCase()}> Tj`;
}

export function buildA4PdfBuffer(lines: string[], opts: { minBytes?: number } = {}): Buffer {
  const maxLinesPerPage = 42;
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += maxLinesPerPage) {
    pages.push(lines.slice(i, i + maxLinesPerPage));
  }
  if (pages.length === 0) pages.push(['Empty Document']);

  const objects: string[] = [];
  // 1: Catalog, 2: Pages, 3: Font
  const pageObjIds: number[] = [];
  let nextId = 4;

  const pageEntries: Array<{ pageId: number; contentId: number; streamBytes: Buffer }> = [];
  for (const pageLines of pages) {
    const pageId = nextId++;
    const contentId = nextId++;
    pageObjIds.push(pageId);

    const ops: string[] = ['BT', '/F1 10 Tf', '50 780 Td', '14 TL'];
    for (let idx = 0; idx < pageLines.length; idx += 1) {
      const text = pageLines[idx] ?? '';
      ops.push(encodePdfTextOperand(text));
      if (idx < pageLines.length - 1) ops.push('T*');
    }
    ops.push('ET');
    // Ensure non-trivial content stream > 1KB if requested
    if (opts.minBytes && pages.length === 1) {
      ops.push(`% padding ${'x'.repeat(Math.max(0, 600))}`);
    }
    const streamBytes = zlib.deflateSync(Buffer.from(ops.join('\n'), 'utf8'));
    pageEntries.push({ pageId, contentId, streamBytes });
  }

  objects[1] = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`;
  objects[3] = '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n';

  const bodyChunks: Buffer[] = [Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'latin1')];
  const offsets: number[] = [];
  let currentOffset = bodyChunks[0]!.length;

  const pushObj = (id: number, content: Buffer) => {
    offsets[id] = currentOffset;
    bodyChunks.push(content);
    currentOffset += content.length;
  };

  for (let id = 1; id <= 3; id += 1) {
    pushObj(id, Buffer.from(objects[id]!, 'latin1'));
  }

  for (const entry of pageEntries) {
    const pageStr = `${entry.pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 3 0 R >> >> /Contents ${entry.contentId} 0 R >>\nendobj\n`;
    pushObj(entry.pageId, Buffer.from(pageStr, 'latin1'));

    const header = Buffer.from(
      `${entry.contentId} 0 obj\n<< /Length ${entry.streamBytes.length} /Filter /FlateDecode >>\nstream\n`,
      'latin1',
    );
    const footer = Buffer.from('\nendstream\nendobj\n', 'latin1');
    pushObj(entry.contentId, Buffer.concat([header, entry.streamBytes, footer]));
  }

  const totalObjects = nextId;
  const xrefStart = currentOffset;
  const xrefLines: string[] = [`xref\n0 ${totalObjects}\n0000000000 65535 f \n`];
  for (let id = 1; id < totalObjects; id += 1) {
    const off = String(offsets[id] ?? 0).padStart(10, '0');
    xrefLines.push(`${off} 00000 n \n`);
  }
  const trailer = `trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  bodyChunks.push(Buffer.from(xrefLines.join('') + trailer, 'latin1'));

  const result = Buffer.concat(bodyChunks);
  if (opts.minBytes && result.length < opts.minBytes) {
    const padSize = opts.minBytes - result.length;
    const commentPad = Buffer.from(`\n%${'A'.repeat(padSize)}\n`, 'latin1');
    return Buffer.concat([result, commentPad]);
  }
  return result;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC32_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(files: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, 'utf8');
    const uncompressed = file.data;
    const compressed = zlib.deflateRawSync(uncompressed);
    const checksum = crc32(uncompressed);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0, 6); // flags
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0, 12); // mod date
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildA4DocxBuffer(paragraphs: string[]): Buffer {
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;

  const pNodes = paragraphs
    .map(
      line =>
        `<w:p><w:r><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`,
    )
    .join('\n    ');

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${pNodes}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  return buildZipBuffer([
    { name: '[Content_Types].xml', data: Buffer.from(contentTypes, 'utf8') },
    { name: '_rels/.rels', data: Buffer.from(rels, 'utf8') },
    { name: 'word/_rels/document.xml.rels', data: Buffer.from(docRels, 'utf8') },
    { name: 'word/document.xml', data: Buffer.from(documentXml, 'utf8') },
  ]);
}

// ── Realistic Personas & Boundary Fixtures ──────────────────────────────────

export interface PersonaFixture {
  key: string;
  userJobId: string;
  jobId: string;
  candidateName: string;
  candidateEmail: string;
  roleTitle: string;
  company: string;
  location: string;
  jdDescription: string;
  expectedKeywords: string[];
  expectedEmployers: string[];
  expectedSkills: string[];
  forbiddenHallucinations: string[];
  cvLines: string[];
}

export const PERSONA_FIXTURES: Record<string, PersonaFixture> = {
  FRONTEND_REACT: {
    key: 'FRONTEND_REACT',
    userJobId: 'dddddddd-dddd-dddd-dddd-ddddddddddd1',
    jobId: 'cccccccc-cccc-cccc-cccc-ccccccccccc1',
    candidateName: 'Orla Gallagher',
    candidateEmail: 'orla.gallagher@example.ie',
    roleTitle: 'Senior Frontend Engineer (React)',
    company: 'TechWave Ireland',
    location: 'Dublin (Hybrid)',
    jdDescription:
      '## About the Role\n\nTechWave is looking for a Senior Frontend Engineer to lead our customer portal redesign. You will work closely with our design team to implement a premium, high-performance dashboard.\n\n## Requirements\n\n- 5+ years experience with React.\n- Strong TypeScript skills.\n- Experience with Tailwind CSS and Framer Motion.\n- Knowledge of accessibility best practices.',
    expectedKeywords: ['React', 'TypeScript', 'Tailwind CSS', 'Framer Motion', 'Accessibility'],
    expectedEmployers: ['Emerald Cloud Systems', 'Harbour Fintech', 'Liffey Labs'],
    expectedSkills: ['React', 'TypeScript', 'Tailwind CSS', 'Redux', 'Vite', 'Playwright', 'Docker'],
    forbiddenHallucinations: ['GraphQL'],
    cvLines: [
      'Orla Gallagher',
      'orla.gallagher@example.ie | Dublin, Ireland | linkedin.com/in/orla-gallagher',
      '## Professional Summary',
      'Senior frontend engineer with 6 years building accessible React and TypeScript applications.',
      '## Skills',
      'Frontend: React, TypeScript, Tailwind CSS, Redux, Accessibility (WCAG)',
      'Vite',
      'Playwright',
      'Docker',
      '## Experience',
      'Senior Frontend Engineer | Emerald Cloud Systems | 2022 – Present | Dublin',
      '- Built customer portal interfaces with React, TypeScript, and Tailwind CSS.',
      'Frontend Developer | Harbour Fintech | 2020 – 2022 | Dublin',
      '- Reduced UI regressions using Playwright end-to-end test suites.',
      'UI Engineer | Liffey Labs | 2018 – 2020 | Dublin',
      '- Delivered accessible design system components.',
      '## Education',
      'BSc Computer Science, University College Dublin (2018)',
      '## Certifications',
      'Certified Web Accessibility Specialist (In Progress)',
    ],
  },
  SWE_BACKEND: {
    key: 'SWE_BACKEND',
    userJobId: 'dddddddd-dddd-dddd-dddd-ddddddddddd2',
    jobId: 'cccccccc-cccc-cccc-cccc-ccccccccccc2',
    candidateName: 'Conor Murphy',
    candidateEmail: 'conor.murphy@example.ie',
    roleTitle: 'Backend Software Engineer',
    company: 'Stripe',
    location: 'Dublin (Hybrid)',
    jdDescription:
      'Backend Software Engineer at Stripe Fintech Dublin. Requirements: Go, Python, distributed systems, PostgreSQL, Redis, Docker, Continuous Integration (CI/CD).',
    expectedKeywords: ['Go', 'Python', 'PostgreSQL', 'Docker', 'CI/CD'],
    expectedEmployers: ['Emerald Cloud Systems', 'Harbour Payments'],
    expectedSkills: ['Python', 'Go', 'PostgreSQL', 'REST APIs', 'Redis', 'Docker', 'CI/CD'],
    forbiddenHallucinations: ['Rust'],
    cvLines: [
      'Conor Murphy',
      'conor.murphy@example.ie | Dublin, Ireland | linkedin.com/in/conor-murphy',
      '## Professional Summary',
      'Backend Software Engineer with 4 years designing resilient APIs in Python and Go.',
      '## Skills',
      'Backend: Python, Go, PostgreSQL, REST APIs, Redis',
      'Docker',
      'CI/CD',
      '## Experience',
      'Software Engineer | Emerald Cloud Systems | 2022 – Present | Dublin',
      '- Built distributed payment webhooks in Go and PostgreSQL.',
      'Backend Developer | Harbour Payments | 2020 – 2022 | Dublin',
      '- Containerised Python microservices with Docker and Redis.',
      '## Education',
      'BSc Computer Science, Dublin City University (2020)',
    ],
  },
  SENIOR_JAVA: {
    key: 'SENIOR_JAVA',
    userJobId: 'dddddddd-dddd-dddd-dddd-ddddddddddd3',
    jobId: 'cccccccc-cccc-cccc-cccc-ccccccccccc3',
    candidateName: 'Niamh Byrne',
    candidateEmail: 'niamh.byrne@example.ie',
    roleTitle: 'Senior Java Backend Engineer',
    company: 'Dublin Financial Services',
    location: 'Dublin',
    jdDescription:
      'Senior Java Backend Engineer for Dublin Financial Services. Build regulated microservices using Java 21, Spring Boot, Kafka, PostgreSQL, Kubernetes (K8s), and PCI-DSS controls.',
    expectedKeywords: ['Java 21', 'Spring Boot', 'Kafka', 'Kubernetes (K8s)', 'PCI-DSS'],
    expectedEmployers: ['Hibernia FinTech', 'Liffey Banking Tech', 'Cork Enterprise Software'],
    expectedSkills: ['Java 21', 'Spring Boot', 'Kafka', 'PostgreSQL', 'Kubernetes (K8s)', 'AWS', 'Docker'],
    forbiddenHallucinations: ['Scala'],
    cvLines: [
      'Niamh Byrne',
      'niamh.byrne@example.ie | Dublin, Ireland | linkedin.com/in/niamh-byrne',
      '## Professional Summary',
      'Senior Java engineer with 7 years building Spring Boot and Kafka banking systems.',
      '## Skills',
      'Core: Java 21, Spring Boot, Kafka, PostgreSQL, Kubernetes (K8s), AWS',
      'Docker',
      '## Experience',
      'Senior Java Engineer | Hibernia FinTech | 2022 – Present | Dublin',
      '- Led microservices migration onto Kubernetes (K8s) with Spring Boot.',
      'Backend Engineer | Liffey Banking Tech | 2019 – 2022 | Dublin',
      '- Built high-throughput Kafka settlement pipelines.',
      'Java Developer | Cork Enterprise Software | 2017 – 2019 | Cork',
      '- Maintained PostgreSQL data access services.',
      '## Education',
      'BEng Software Engineering, University of Galway (2017)',
      '## Certifications',
      'AWS Solutions Architect – Associate; Kubernetes Security Specialist (In Progress)',
    ],
  },
  PRODUCT_PLATFORM: {
    key: 'PRODUCT_PLATFORM',
    userJobId: 'dddddddd-dddd-dddd-dddd-ddddddddddd4',
    jobId: 'cccccccc-cccc-cccc-cccc-ccccccccccc4',
    candidateName: 'Aoife Doyle',
    candidateEmail: 'aoife.doyle@example.ie',
    roleTitle: 'Senior Platform Product Manager',
    company: 'Dublin SaaS',
    location: 'Dublin (Hybrid)',
    jdDescription:
      'Senior Platform Product Manager at Dublin SaaS. Own Developer Experience (DX), API strategy, cross-functional Agile delivery, OKRs, and SQL product analytics.',
    expectedKeywords: ['Developer Experience (DX)', 'API strategy', 'OKRs', 'Agile', 'SQL'],
    expectedEmployers: ['Clover Cloud Platform', 'Bayside Software'],
    expectedSkills: ['Product Roadmap', 'Developer Experience (DX)', 'API Strategy', 'OKRs', 'SQL', 'Agile'],
    forbiddenHallucinations: ['Terraform'],
    cvLines: [
      'Aoife Doyle',
      'aoife.doyle@example.ie | Dublin, Ireland | linkedin.com/in/aoife-doyle',
      '## Professional Summary',
      'Technical Product Manager with 6 years leading API platform and Developer Experience programmes.',
      '## Skills',
      'Product: Product Roadmap, Developer Experience (DX), API Strategy, OKRs, SQL, Agile',
      '## Experience',
      'Platform Product Manager | Clover Cloud Platform | 2021 – Present | Dublin',
      '- Owned public API strategy and Developer Experience (DX) portal.',
      'Technical Product Manager | Bayside Software | 2018 – 2021 | Dublin',
      '- Delivered quarterly OKRs using SQL adoption metrics.',
      '## Education',
      'MSc Management & Information Systems, UCD Smurfit (2018)',
    ],
  },
  DATA_AI: {
    key: 'DATA_AI',
    userJobId: 'dddddddd-dddd-dddd-dddd-ddddddddddd5',
    jobId: 'cccccccc-cccc-cccc-cccc-ccccccccccc5',
    candidateName: 'Ciaran Walsh',
    candidateEmail: 'ciaran.walsh@example.ie',
    roleTitle: 'Machine Learning & Data Engineer',
    company: 'Dublin AI Lab',
    location: 'Dublin',
    jdDescription:
      'Applied AI / ML Engineer at Dublin AI Lab. Requirements: Python, PyTorch, RAG, Vector Databases, Apache Spark, MLflow, MLOps.',
    expectedKeywords: ['Python', 'PyTorch', 'RAG', 'Apache Spark', 'MLOps'],
    expectedEmployers: ['Gaelic Analytics', 'Atlantic Telemetry'],
    expectedSkills: ['Python', 'PyTorch', 'SQL', 'Apache Spark', 'MLflow', 'LLMs', 'RAG', 'MLOps'],
    forbiddenHallucinations: ['COBOL'],
    cvLines: [
      'Ciaran Walsh',
      'ciaran.walsh@example.ie | Dublin, Ireland | linkedin.com/in/ciaran-walsh',
      '## Professional Summary',
      'Machine Learning & Data Engineer with 5 years shipping PyTorch, Spark, and MLOps pipelines.',
      '## Skills',
      'ML & Data: Python, PyTorch, SQL, Apache Spark, MLflow',
      'LLMs',
      'RAG',
      'MLOps',
      '## Experience',
      'Machine Learning Engineer | Gaelic Analytics | 2022 – Present | Dublin',
      '- Built production RAG retrieval pipelines with PyTorch and MLflow.',
      'Data Engineer | Atlantic Telemetry | 2020 – 2022 | Dublin',
      '- Scaled Apache Spark ETL jobs over multi-terabyte datasets.',
      '## Education',
      'MSc Data Science, Trinity College Dublin (2020)',
    ],
  },
};

export const BOUNDARY_CVS = {
  PLAIN_UNSTRUCTURED: [
    'Orla Gallagher',
    'orla.gallagher@example.ie | Dublin',
    'EXPERIENCE',
    'Senior Frontend Engineer at Emerald Cloud Systems (2022 - Present) building React and TypeScript portals.',
    'SKILLS',
    'React, TypeScript, Tailwind CSS, Docker',
    'EDUCATION',
    'BSc Computer Science, University College Dublin (2018)',
  ],
  MIXED_SKILLS: [
    'Orla Gallagher',
    'orla.gallagher@example.ie | Dublin',
    '## Skills',
    'Languages: Java, Python',
    'Docker',
    'Kafka',
    '## Experience',
    'Software Engineer | Emerald Cloud Systems | 2021 – Present | Dublin',
    '- Built backend services in Java and Python.',
    '## Education',
    'BSc Computer Science, UCD (2020)',
  ],
  MULTI_ROLE_FOUR: [
    'Orla Gallagher',
    'orla.gallagher@example.ie | Dublin',
    '## Skills',
    'React, TypeScript, Tailwind CSS, Redux, Docker, PostgreSQL',
    '## Experience',
    'Senior Frontend Engineer | NorthStar Payments | 2023 – Present | Dublin',
    '- Built real-time dashboard interfaces.',
    'Frontend Engineer | Emerald Cloud Systems | 2021 – 2023 | Dublin',
    '- Delivered customer onboarding portals.',
    'Software Developer | Liffey Digital | 2019 – 2021 | Dublin',
    '- Built REST integrations and UI workflows.',
    'Junior Web Developer | Shannon Web Studio | 2017 – 2019 | Galway',
    '- Maintained client web applications.',
    '## Education',
    'BSc Computer Science, University of Galway (2017)',
  ],
  UNICODE_SPECIAL: [
    "Seán Ó'Connor",
    'sean.oconnor@example.ie | Dublin (São Paulo café hub)',
    '## Skills',
    'C++, C#, Linux, Docker, PostgreSQL',
    '## Experience',
    'Lead Systems Engineer | Dublin Quant Systems | 2022 – Present | Dublin',
    '- Built low-latency trading feeds (€90k–€110k budget programme).',
    'Senior C++ Developer | Liffey FinTech | 2019 – 2022 | Dublin',
    '- Maintained core C++ & C# execution engines.',
    '## Education',
    'BSc Computer Science, Trinity College Dublin (2019)',
  ],
  GAP_NO_RUST: [
    'Orla Gallagher',
    'orla.gallagher@example.ie | Dublin',
    '## Skills',
    'Java, Spring Boot, PostgreSQL, Docker',
    '## Experience',
    'Backend Software Engineer | Emerald Cloud Systems | 2021 – Present | Dublin',
    '- Built Spring Boot services backed by PostgreSQL.',
    'Java Developer | Shannon Payments | 2019 – 2021 | Dublin',
    '- Maintained Java REST APIs.',
    '## Education',
    'BSc Computer Science, University College Dublin (2019)',
  ],
  CV_REPLACEMENT_V2: [
    'Orla Gallagher',
    'orla.gallagher@example.ie | Dublin',
    '## Skills',
    'React, TypeScript, Tailwind CSS, Vite, Playwright, GraphQL',
    '## Experience',
    'Principal UI Engineer | Atlas Cloud | 2023 – Present | Dublin',
    '- Led platform UI architecture in React and TypeScript.',
    'Frontend Developer | Kestrel Digital | 2020 – 2023 | Dublin',
    '- Shipped high-traffic customer portals.',
    '## Education',
    'BSc Computer Science, Trinity College Dublin (2020)',
  ],
};

// ── UI Helpers ──────────────────────────────────────────────────────────────

export async function openJobSkillsTab(page: Page, userJobId: string): Promise<void> {
  await page.goto(`/jobs/${userJobId}?tab=skills`);
  await expect(page.getByRole('tab', { name: /AI Skills/i })).toHaveAttribute('aria-selected', 'true', {
    timeout: 15_000,
  });
}

export async function clickSkillCard(
  page: Page,
  label: 'Tailor My CV' | 'Cover Letter',
): Promise<void> {
  const card = page.locator('.job-detail-skill-card[role="button"]').filter({ hasText: label });
  await expect(card).toBeVisible({ timeout: 15_000 });
  await card.click();
}

export async function waitForSkillModal(page: Page): Promise<void> {
  await expect(page.locator('[data-testid="job-skill-modal"][role="dialog"]')).toBeVisible({
    timeout: 15_000,
  });
}

export async function readNavUsagePills(page: Page): Promise<{
  jobsText: string;
  tokensText: string;
  skillsText: string;
}> {
  const jobsPill = page.getByLabel(/Jobs: .* remaining/i);
  const tokensPill = page.getByLabel(/Tokens: .* remaining/i);
  const skillsPill = page.getByLabel(/Skills: .* remaining/i);
  await expect(tokensPill).toBeVisible({ timeout: 15_000 });
  return {
    jobsText: (await jobsPill.innerText()).trim(),
    tokensText: (await tokensPill.innerText()).trim(),
    skillsText: (await skillsPill.innerText()).trim(),
  };
}
