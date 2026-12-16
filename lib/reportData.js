import { prisma } from '@/lib/db';
import { getGradeBands, getScoreLimits, gradeFor } from '@/lib/academic';
import { getSettings, phoneList } from '@/lib/settings';
import { studentName, TERM_NAMES } from '@/lib/utils';
import { parseScale } from '@/lib/traits';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// '2027-01-11' -> '11th January, 2027'
function longDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return '';
  const day = Number(m[3]);
  const suffix = day % 100 >= 11 && day % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[day % 10] || 'th');
  return `${day}${suffix} ${MONTHS[Number(m[2]) - 1]}, ${m[1]}`;
}

// Builds the plain data the PDF report sheet is drawn from. Used by the student,
// teacher and admin pages. Only APPROVED results are ever included; the student
// portal also requires them to be published.
//
// Returns a Map: studentId -> report data (students with no results are left out).
export async function buildReports({ studentIds, termId, publishedOnly = false }) {
  const out = new Map();
  if (!studentIds.length || !termId) return out;

  const [settings, bands, limits, term, students, results, remarks, traitList, ratingRows] = await Promise.all([
    getSettings(),
    getGradeBands(),
    getScoreLimits(),
    prisma.term.findUnique({ where: { id: termId }, include: { session: true } }),
    prisma.student.findMany({ where: { id: { in: studentIds } }, include: { class: true, branch: true } }),
    prisma.result.findMany({
      where: {
        studentId: { in: studentIds },
        total: { not: null },
        submission: { termId, status: 'APPROVED', ...(publishedOnly ? { published: true } : {}) },
      },
      include: { submission: { include: { subject: true } } },
    }),
    prisma.reportRemark.findMany({ where: { termId, studentId: { in: studentIds } } }),
    prisma.trait.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
    prisma.traitRating.findMany({ where: { termId, studentId: { in: studentIds } } }),
  ]);
  if (!term) return out;

  // School fees for the NEXT term (set on the School fees page), per class. The next term is the
  // following term of this session, or 1st Term of the next session after 3rd Term.
  let nextTermName = '';
  const feeByClass = new Map();
  {
    let next = null;
    if (term.number < 3) {
      next = await prisma.term.findUnique({ where: { sessionId_number: { sessionId: term.sessionId, number: term.number + 1 } } });
    } else {
      const m = /^(\d{4})\/(\d{4})$/.exec(term.session.name);
      if (m) {
        const nextSession = await prisma.academicSession.findUnique({ where: { name: `${Number(m[1]) + 1}/${Number(m[2]) + 1}` } });
        if (nextSession) next = await prisma.term.findUnique({ where: { sessionId_number: { sessionId: nextSession.id, number: 1 } } });
      }
    }
    if (next) {
      nextTermName = TERM_NAMES[next.number];
      const classIds = [...new Set(students.map((s) => s.classId))];
      const fees = await prisma.classFee.findMany({ where: { termId: next.id, classId: { in: classIds } } });
      for (const f of fees) feeByClass.set(f.classId, f.amount);
    }
  }

  const website = String(process.env.NEXT_PUBLIC_SITE_URL || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
  const scale = parseScale(settings.traitScale);
  const bandList = bands.map((b) => ({ grade: b.grade, min: b.minScore, max: b.maxScore, remark: b.remark }));

  for (const st of students) {
    const rows = results
      .filter((r) => r.studentId === st.id)
      .sort((a, b) => a.submission.subject.name.localeCompare(b.submission.subject.name));
    if (!rows.length) continue;
    const totalMarks = rows.reduce((n, r) => n + (r.total || 0), 0);
    const average = Math.round((totalMarks / rows.length) * 10) / 10;
    const rem = remarks.find((x) => x.studentId === st.id);
    // affective and psychomotor traits with this pupil's ratings (null = not rated yet)
    const mine = new Map(ratingRows.filter((r) => r.studentId === st.id).map((r) => [r.traitId, r.rating]));
    const pick = (kind) => traitList.filter((t) => t.kind === kind).map((t) => ({ name: t.name, rating: mine.has(t.id) ? mine.get(t.id) : null }));
    const affective = pick('AFFECTIVE'), psychomotor = pick('PSYCHOMOTOR');
    out.set(st.id, {
      schoolName: settings.schoolName,
      motto: settings.motto || '',
      logo: settings.logo || '',
      stamp: settings.stamp || '',
      website,
      address: st.branch.address || '',
      phones: st.branch.phones || phoneList(settings).join(', '),
      student: {
        name: studentName(st),
        admissionNo: st.admissionNo,
        gender: st.gender || '',
        className: st.class.name,
        branchName: st.branch.name,
        photoUrl: st.photoPath ? `/api/photo/student/${st.id}` : null,
        initials: `${st.firstName?.[0] || ''}${st.surname?.[0] || ''}`.toUpperCase(),
      },
      session: term.session.name,
      term: TERM_NAMES[term.number],
      daysOpen: term.daysOpen ?? null,
      daysPresent: rem?.daysPresent ?? null,
      nextTermBegins: longDate(term.nextTermBegins),
      nextTermFee: feeByClass.has(st.classId) ? { label: nextTermName, amount: feeByClass.get(st.classId) } : null,
      limits,
      rows: rows.map((r) => ({
        subject: r.submission.subject.name, ca1: r.ca1, ca2: r.ca2, ca: r.ca, exam: r.exam, total: r.total,
        grade: r.grade || '', remark: r.remark || '', teacherRemark: r.teacherRemark || '',
      })),
      subjects: rows.length,
      totalMarks: Math.round(totalMarks * 10) / 10,
      average,
      overall: gradeFor(average, bands),
      bands: bandList,
      traits: affective.length || psychomotor.length ? { affective, psychomotor, scale } : null,
      classTeacherRemark: rem?.classTeacherRemark || '',
      principalRemark: rem?.principalRemark || '',
    });
  }
  return out;
}

// Every term in which this student has approved results, newest first.
export async function studentTerms(studentId) {
  const rows = await prisma.result.findMany({
    where: { studentId, total: { not: null }, submission: { status: 'APPROVED' } },
    select: { submission: { select: { termId: true, term: { select: { number: true, session: { select: { name: true } } } } } } },
  });
  const seen = new Map();
  for (const r of rows) {
    const t = r.submission;
    if (!seen.has(t.termId)) seen.set(t.termId, { termId: t.termId, session: t.term.session.name, number: t.term.number });
  }
  return [...seen.values()].sort((a, b) => b.session.localeCompare(a.session) || b.number - a.number);
}
