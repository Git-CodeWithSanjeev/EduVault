/**
 * PDF Chapter & URL Generator Utilities
 */

import { NCERT_FULL_CHAPTER_NAMES, NCERT_FULL_CHAPTER_COUNTS } from '../data/ncert-catalog.js';
import { STORED_NCERT_CODE_SET, storedNcertChapterIds } from '../data/stored-ncert-codes.js';
import { proxyUrl } from './pdf-url.js';

export { proxyUrl };

function chapterSourceUrl(cloudUrl, fallbackUrl) {
  return cloudUrl || fallbackUrl || '';
}

export const NCERT_CHAPTER_COUNTS = {
  ...NCERT_FULL_CHAPTER_COUNTS,
  aemr1: 9, // Class 1 English Mridang
  lech1: 5, // Class 12 Chemistry Part 1
  lech2: 5, // Class 12 Chemistry Part 2
  leph1: 8, // Class 12 Physics Part 1
  leph2: 6, // Class 12 Physics Part 2
  lemh1: 6, // Class 12 Math Part 1
  lemh2: 7, // Class 12 Math Part 2
  kech1: 6, // Class 11 Chemistry Part 1
  kech2: 3, // Class 11 Chemistry Part 2
  kepy1: 7, // Class 11 Physics Part 1
  kepy2: 7, // Class 11 Physics Part 2
  kemh1: 14, // Class 11 Math
  jebh1: 5, // Class 12 Biology
  kebo1: 19, // Class 11 Biology
  jesc1: 13, // Class 10 Science
  jemh1: 14, // Class 10 Math
  keph1: 7,
  keph2: 7,
  khac1: 7,
  khac2: 2,
  khbo1: 19,
  khch1: 6,
  khch2: 3,
  khec1: 8,
  khmh1: 14,
  khph1: 7,
  khph2: 7,
  keac2: 2,
  kegy2: 14,
  kegy3: 6,
  kehs1: 7,
  khbs1: 11,
  legy3: 4,
  lehs3: 4,
  lekl1: 18,
  lepy1: 7,
  lesy1: 7,
  lhac2: 5,
  lhan1: 3,
  lhat1: 17,
  lhbs2: 3,
  lhec2: 5,
  lhgy1: 8,
  lhgy2: 9,
  lhgy3: 4,
  lhhs2: 4,
  lhhs3: 4,
  lhps1: 8,
  lhpy1: 7,
  lhsy2: 8,
  lhvt1: 3,
};

export const NCERT_CHAPTER_NAMES = {
  ...NCERT_FULL_CHAPTER_NAMES,
  aemr1: [
    'Two Little Hands',
    'Greetings',
    'Picture Reading',
    'The Cap-seller and the Monkeys',
    'A Bell for the Cat',
    'The Ant and the Dove',
    'Catch Me if You Can',
    'The Clever Chick',
    'We Love Our School',
  ],
  leph1: [
    'Electric Charges and Fields',
    'Electrostatic Potential and Capacitance',
    'Current Electricity',
    'Moving Charges and Magnetism',
    'Magnetism and Matter',
    'Electromagnetic Induction',
    'Alternating Current',
    'Electromagnetic Waves',
  ],
  leph2: [
    'Ray Optics and Optical Instruments',
    'Wave Optics',
    'Dual Nature of Radiation and Matter',
    'Atoms',
    'Nuclei',
    'Semiconductor Electronics: Materials, Devices and Simple Circuits',
  ],
  lech1: [
    'Solutions',
    'Electrochemistry',
    'Chemical Kinetics',
    'The d- and f-Block Elements',
    'Coordination Compounds',
  ],
  lech2: [
    'Haloalkanes and Haloarenes',
    'Alcohols, Phenols and Ethers',
    'Aldehydes, Ketones and Carboxylic Acids',
    'Amines',
    'Biomolecules',
  ],
  lemh1: [
    'Relations and Functions',
    'Inverse Trigonometric Functions',
    'Matrices',
    'Determinants',
    'Continuity and Differentiability',
    'Application of Derivatives',
  ],
  lemh2: [
    'Integrals',
    'Application of Integrals',
    'Differential Equations',
    'Vector Algebra',
    'Three Dimensional Geometry',
    'Linear Programming',
    'Probability',
  ],
  kepy1: [
    'Units and Measurements',
    'Motion in a Straight Line',
    'Motion in a Plane',
    'Laws of Motion',
    'Work, Energy and Power',
    'System of Particles and Rotational Motion',
    'Gravitation',
  ],
  kepy2: [
    'Mechanical Properties of Solids',
    'Mechanical Properties of Fluids',
    'Thermal Properties of Matter',
    'Thermodynamics',
    'Kinetic Theory',
    'Oscillations',
    'Waves',
  ],
  kech1: [
    'Some Basic Concepts of Chemistry',
    'Structure of Atom',
    'Classification of Elements and Periodicity in Properties',
    'Chemical Bonding and Molecular Structure',
    'Chemical Thermodynamics',
    'Equilibrium',
  ],
  kech2: [
    'Redox Reactions',
    'Organic Chemistry: Some Basic Principles and Techniques',
    'Hydrocarbons',
  ],
  kemh1: [
    'Sets',
    'Relations and Functions',
    'Trigonometric Functions',
    'Complex Numbers and Quadratic Equations',
    'Linear Inequalities',
    'Permutations and Combinations',
    'Binomial Theorem',
    'Sequences and Series',
    'Straight Lines',
    'Conic Sections',
    'Introduction to Three Dimensional Geometry',
    'Limits and Derivatives',
    'Statistics',
    'Probability',
  ],
  jebh1: [
    'Sexual Reproduction in Flowering Plants',
    'Human Reproduction',
    'Reproductive Health',
    'Principles of Inheritance and Variation',
    'Molecular Basis of Inheritance',
  ],
};

const CLOUD_R2_BASE = (
  process.env.NEXT_PUBLIC_R2_PUBLIC_URL ||
  (typeof window === 'undefined'
    ? process.env.R2_PUBLIC_URL || process.env.VITE_R2_PUBLIC_URL
    : '') ||
  'https://pub-54ce43e6ab02460299838f807b567083.r2.dev'
).replace(/\/+$/, '');
const NCERT_PDF_BASE = 'https://ncert.nic.in/textbook/pdf';

function ncertCodeFromBook(book) {
  const match = book?.url ? book.url.match(/\/pdf\/([a-z0-9]+)dd\.zip/i) : null;
  return match ? match[1].toLowerCase() : (book?.code ? String(book.code).toLowerCase() : '');
}

function hostedChapterUrls(code, fileName, officialUrl = '') {
  const stored = Boolean(code && STORED_NCERT_CODE_SET.has(code));
  const cloudUrl = stored ? `${CLOUD_R2_BASE}/ncert/${code}/${fileName}` : '';
  const sourceUrl = officialUrl || `${NCERT_PDF_BASE}/${fileName}`;
  return {
    pdfUrl: cloudUrl || sourceUrl,
    cloudUrl,
  };
}

/** Generate the list of chapter PDF URLs mapped directly to Cloudflare R2 when hosted. */
export function getChapterPdfUrls(book) {
  if (!book) return [];

  const code = ncertCodeFromBook(book);

  // Stored NCERT books list exactly the chapters available in R2
  if (code && STORED_NCERT_CODE_SET.has(code)) {
    const existing = new Map((Array.isArray(book.chapters) ? book.chapters : []).map((ch) => [ch.id, ch]));
    const namesList = NCERT_CHAPTER_NAMES[code] || [];
    const ids = storedNcertChapterIds(code);
    const numbered = ids.filter((id) => id !== 'ps' && id !== 'an');
    return ids.map((id) => {
      const ch = existing.get(id);
      const hosted = hostedChapterUrls(code, `${code}${id}.pdf`, ch?.pdfUrl);
      const cloudUrl = ch?.cloudUrl || hosted.cloudUrl;
      let name = ch?.name;
      if (id === 'an') name = `${numbered.length + 1}. Answers & Solutions`;
      if (!name) {
        if (id === 'ps') {
          name = '0. Prelims & Index';
        } else {
          const position = numbered.indexOf(id) + 1;
          const title = position === Number(id) ? namesList[position - 1] : '';
          name = `${position}. ${title || `Chapter ${position}`}`;
        }
      }
      return { ...ch, id, name, pdfUrl: cloudUrl, cloudUrl };
    });
  }

  // 1. If book already has real structured chapters
  if (Array.isArray(book.chapters) && book.chapters.length > 0) {
    return book.chapters.map((ch) => {
      const fileName = ch.pdfUrl ? ch.pdfUrl.split('/').pop() : `${ch.id}.pdf`;
      const hosted = hostedChapterUrls(code || book.code || '', fileName, ch.pdfUrl);
      const cloudUrl = ch.cloudUrl && STORED_NCERT_CODE_SET.has(code) ? ch.cloudUrl : hosted.cloudUrl;
      return {
        ...ch,
        pdfUrl: chapterSourceUrl(cloudUrl, ch.pdfUrl || hosted.pdfUrl),
        cloudUrl,
      };
    });
  }

  // 2. Derive from NCERT code. Only stored books get invented R2 URLs.
  if (book.source === 'NCERT' && (book.url || book.code) && code) {
    const allCounts = { ...NCERT_FULL_CHAPTER_COUNTS, ...NCERT_CHAPTER_COUNTS };
    const allNames = { ...NCERT_FULL_CHAPTER_NAMES, ...NCERT_CHAPTER_NAMES };
    const count = allCounts[code] || (allNames[code]?.length) || 6;
    const namesList = allNames[code] || [];
    const prelim = hostedChapterUrls(code, `${code}ps.pdf`);
    const list = [
      {
        id: 'ps',
        name: '0. Prelims & Index',
        ...prelim,
      },
    ];

    for (let i = 1; i <= count; i++) {
      const numStr = String(i).padStart(2, '0');
      const chapterTitle = namesList[i - 1] ? `${i}. ${namesList[i - 1]}` : `${i}. Chapter ${i}`;
      list.push({
        id: numStr,
        name: chapterTitle,
        ...hostedChapterUrls(code, `${code}${numStr}.pdf`),
      });
    }

    list.push({
      id: 'an',
      name: `${count + 1}. Answers & Solutions`,
      ...hostedChapterUrls(code, `${code}an.pdf`),
    });

    return list;
  }

  const fallbackUrl = book.cloudUrl || book.pdfUrl || book.url;
  return [
    { id: 'full', name: `${book.title} (Full PDF)`, pdfUrl: chapterSourceUrl(book.cloudUrl, fallbackUrl), cloudUrl: book.cloudUrl || '' },
  ];
}


