import type { PublicationItem } from './portalLogic.ts';

function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/\s+/g, ' ')
    .trim();
}

const PUBLICATION_ASCII_TITLES: Record<string, { title: string; subtitle: string; summary: string[] }> = {
  'pub-1': {
    title: 'Sangar-e Mahalleh Monthly — Issue 14 (Azar 1405)',
    subtitle: 'Shahid Dastgheib Basij Resistance Base — Kangavar',
    summary: [
      'Special Issue: Community Jehadi & Cultural Activities',
      '1. Autumn 1405 Momenaneh Aid Distribution Report (120 Households)',
      '2. Shahid Dastgheib Cultural Library New Collection (300+ Books)',
      '3. Winter Salehin Educational Circles Schedule & Skill Workshops',
      'Contact: Kangavar, Shahid Dastgheib Neighborhood | Tel: 083-48223100',
    ],
  },
  'pub-2': {
    title: 'Yadnameh Shohada-ye Mahalleh Dastgheib — Vol. 6',
    subtitle: 'Shahid Dastgheib Basij Resistance Base — Kangavar',
    summary: [
      'Biographies and Spiritual Testaments of Neighborhood Martyrs',
      '1. Historical Archive & Oral Memoirs of Kangavar Veterans',
      '2. Selected Ethical Guidance and Testaments for Youth',
      '3. Map and Guide to Martyrs Memorial Sites in Kangavar',
      'Contact: Kangavar, Shahid Dastgheib Neighborhood | Tel: 083-48223100',
    ],
  },
  'pub-3': {
    title: 'Salehin Circles Educational Guide — Autumn/Winter 1405',
    subtitle: 'Shahid Dastgheib Basij Resistance Base — Kangavar',
    summary: [
      'Curriculum & Mentorship Handbook for Cultural Instructors',
      '1. Weekly Ethical and Insightful Discussion Topics for Teens',
      '2. Framework for Neighborhood Reading Circles and One-Day Camps',
      '3. Progress Assessment and Family Counseling Guidelines',
      'Contact: Kangavar, Shahid Dastgheib Neighborhood | Tel: 083-48223100',
    ],
  },
};

export function buildPublicationPdfBytes(publication: PublicationItem): Uint8Array {
  const asciiMeta = PUBLICATION_ASCII_TITLES[publication.id] ?? {
    title: escapePdfText(publication.pdfFileName.replace('.pdf', '')),
    subtitle: 'Shahid Dastgheib Basij Resistance Base — Kangavar',
    summary: [
      `Pages: ${publication.pages}`,
      'Official Institutional Digital Archive Release',
    ],
  };

  const lines: string[] = [
    'BT',
    '/F1 16 Tf',
    '54 740 Td',
    `(${escapePdfText(asciiMeta.title)}) Tj`,
    '/F1 11 Tf',
    '0 -24 Td',
    `(${escapePdfText(asciiMeta.subtitle)}) Tj`,
    '0 -18 Td',
    '(----------------------------------------------------------------------) Tj',
  ];

  for (const line of asciiMeta.summary) {
    lines.push('0 -22 Td');
    lines.push(`(${escapePdfText(line)}) Tj`);
  }

  lines.push('0 -32 Td');
  lines.push(`(Archive ID: ${escapePdfText(publication.id)} | Pages: ${publication.pages} | Kangavar Base Portal) Tj`);
  lines.push('ET');

  const streamContent = lines.join('\n');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return new TextEncoder().encode(pdf);
}
