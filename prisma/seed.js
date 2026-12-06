/* Sets up the starting data. Safe to run more than once: it never overwrites
   anything that already exists.  Run with:  npm run db:seed  */
const fs = require('fs');
const path = require('path');

// Load .env without needing an extra package
try {
  const env = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
  for (const line of env.split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i.exec(line);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch (e) { /* no .env file, use real environment */ }

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

const normKey = (s) => String(s).trim().toLowerCase().replace(/\s+/g, ' ');

const BRANCHES = [
  ['Branch A', 'Beside Toplad Filling Station, Oke Ogun Agbabiaka Road.', 1],
  ['Branch B', 'Behind Onireke L.G.A Primary School, Jatto, Manfile, Onireke Village, Upper Gaa-Akanbi, Ilorin, Kwara State, Nigeria.', 2],
];

// The academic structure of the school. NO class arms exist anywhere.
const LEVELS = [
  ['Creche', 1, 'Early care and learning for the youngest children.', ['Creche']],
  ['Kindergarten', 2, 'A first step into structured learning.', ['KG 1', 'KG 2']],
  ['Nursery', 3, 'Building early reading, number and social skills.', ['Nursery One', 'Nursery Two']],
  ['Primary', 4, 'Primary education from Primary 1 to Primary 5.', ['Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5']],
  ['Junior Secondary', 5, 'Junior Secondary School, JSS 1 to JSS 3.', ['JSS 1', 'JSS 2', 'JSS 3']],
  ['Senior Secondary', 6, 'Senior Secondary School, SS 1 to SS 3.', ['SS 1', 'SS 2', 'SS 3']],
  ['Adult Education', 7, 'Learning opportunities for adults.', ['Adult Education']],
];

// A common Nigerian scale. Review it in Admin > Grading and change it if the school uses another.
const GRADES = [
  [70, 100, 'A', 'Excellent'], [60, 69, 'B', 'Very Good'], [50, 59, 'C', 'Good'],
  [45, 49, 'D', 'Fair'], [40, 44, 'E', 'Pass'], [0, 39, 'F', 'Fail'],
];

const PROGRAMMES = [
  ['Tailoring', 'Learn to measure, cut and sew clothing.', '/images/gallery/tailoring.webp'],
  ['Solar design and installation', 'Learn how solar power systems are designed and installed.', '/images/gallery/solar.webp'],
  ['Animal husbandry', 'Learn the care and rearing of farm animals.', null],
];

const GALLERY = [
  ['/images/gallery/science.webp', 'Science'],
  ['/images/gallery/mathematics.webp', 'Mathematics'],
  ['/images/gallery/library.webp', 'Library'],
  ['/images/gallery/tailoring.webp', 'Tailoring'],
  ['/images/gallery/solar.webp', 'Solar installation training'],
  ['/images/gallery/football.webp', 'Pupils at play'],
];

async function main() {
  const out = [];

  // branches (names and details can be edited later in the admin dashboard)
  for (const [name, address, sortOrder] of BRANCHES) {
    await prisma.branch.upsert({ where: { name }, update: {}, create: { name, address, sortOrder } });
  }
  const branches = await prisma.branch.findMany({ orderBy: { sortOrder: 'asc' } });

  // levels and the classes of EACH branch (each branch keeps its own copy)
  for (const [name, sortOrder, description] of LEVELS) {
    await prisma.level.upsert({ where: { name }, update: {}, create: { name, sortOrder, description } });
  }
  const levels = await prisma.level.findMany();
  let order = 0;
  for (const [levelName, , , classNames] of LEVELS) {
    const level = levels.find((l) => l.name === levelName);
    for (const name of classNames) {
      order += 1;
      for (const b of branches) {
        await prisma.schoolClass.upsert({
          where: { branchId_name: { branchId: b.id, name } },
          update: {},
          create: { branchId: b.id, levelId: level.id, name, sortOrder: order },
        });
      }
    }
  }
  out.push(`Branches: ${branches.map((b) => b.name).join(', ')}. Classes created for each branch.`);
  out.push('No subjects, teachers or students were created. Add them in the admin dashboard.');

  // grading
  if ((await prisma.gradeBand.count()) === 0) {
    await prisma.gradeBand.createMany({ data: GRADES.map(([minScore, maxScore, grade, remark]) => ({ minScore, maxScore, grade, remark })) });
  }
  for (const [key, value] of [['maxCA1', '20'], ['maxCA2', '20'], ['maxCA', '40'], ['maxExam', '60']]) {
    await prisma.siteSetting.upsert({ where: { key }, update: {}, create: { key, value } });
  }

  // academic session: shared by both branches. Change it in Admin > Session and term.
  if ((await prisma.academicSession.count()) === 0) {
    await prisma.academicSession.create({
      data: { name: '2026/2027', isCurrent: true, terms: { create: [1, 2, 3].map((n) => ({ number: n, isCurrent: n === 1 })) } },
    });
  }

  // report sheet traits (rated 5 to 1 by class teachers). Edit them in Admin > Report traits.
  if ((await prisma.trait.count()) === 0) {
    const AFFECTIVE = ['Punctuality', 'Attendance', 'Neatness', 'Politeness', 'Relationship with others', 'Perseverance'];
    const PSYCHOMOTOR = ['Handwriting', 'Games', 'Sports', 'Drawing & Painting', 'Craft', 'Musical skills'];
    await prisma.trait.createMany({
      data: [
        ...AFFECTIVE.map((name, i) => ({ kind: 'AFFECTIVE', name, sortOrder: i + 1 })),
        ...PSYCHOMOTOR.map((name, i) => ({ kind: 'PSYCHOMOTOR', name, sortOrder: i + 1 })),
      ],
    });
  }

  // vocational programmes and gallery (replace or edit in the dashboard)
  if ((await prisma.vocationalProgramme.count()) === 0) {
    await prisma.vocationalProgramme.createMany({ data: PROGRAMMES.map(([title, summary, imageUrl], i) => ({ title, summary, imageUrl, sortOrder: i + 1 })) });
  }
  if ((await prisma.galleryImage.count()) === 0) {
    await prisma.galleryImage.createMany({ data: GALLERY.map(([url, caption], i) => ({ url, caption, sortOrder: i + 1 })) });
  }

  // first administrator (created ONCE, from your environment variables)
  const adminName = process.env.ADMIN_USERNAME || 'admin';
  const adminPass = process.env.ADMIN_PASSWORD;
  if (!(await prisma.user.findUnique({ where: { usernameKey: normKey(adminName) } }))) {
    if (!adminPass || adminPass.length < 8) {
      console.error('\nSet ADMIN_PASSWORD (at least 8 characters) in your .env file, then run the seed again.\n');
      process.exit(1);
    }
    await prisma.user.create({
      data: { username: adminName, usernameKey: normKey(adminName), passwordHash: await bcrypt.hash(adminPass, 10), role: 'ADMIN', mustChangePassword: false },
    });
    out.push(`Administrator created. Username: ${adminName}   Password: (the ADMIN_PASSWORD you set)`);
  } else {
    out.push('Administrator already exists. Left unchanged.');
  }

  console.log('\n=== Setup finished ===\n' + out.join('\n') + '\n');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());