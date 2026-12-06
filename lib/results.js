import { prisma } from './db';
import { gradeFor } from './academic';
import { studentName } from './utils';

// Reads 1st CA / 2nd CA / exam scores for each student from a submitted form, validates them
// against the limits set by the administrator and calculates totals and grades.
export function parseScoreRows(fd, students, limits, bands) {
  const rows = [];
  for (const st of students) {
    const rawCa1 = String(fd.get('ca1_' + st.id) ?? '').trim();
    const rawCa2 = String(fd.get('ca2_' + st.id) ?? '').trim();
    const rawEx = String(fd.get('exam_' + st.id) ?? '').trim();
    const teacherRemark = String(fd.get('rm_' + st.id) ?? '').trim().slice(0, 120);
    const parse = (raw, max, label) => {
      if (raw === '') return { v: null };
      const v = Number(raw);
      if (!Number.isFinite(v) || v < 0 || v > max) {
        return { err: `${studentName(st)}: the ${label} score must be a number from 0 to ${max}.` };
      }
      return { v: Math.round(v * 10) / 10 };
    };
    const c1 = parse(rawCa1, limits.maxCA1, '1st CA');
    const c2 = parse(rawCa2, limits.maxCA2, '2nd CA');
    const b = parse(rawEx, limits.maxExam, 'exam');
    if (c1.err || c2.err || b.err) return { error: c1.err || c2.err || b.err };
    // the CA total exists only when BOTH CAs are entered; the grade needs all three scores
    const ca = c1.v != null && c2.v != null ? Math.round((c1.v + c2.v) * 10) / 10 : null;
    const total = ca != null && b.v != null ? Math.round((ca + b.v) * 10) / 10 : null;
    const g = total != null ? gradeFor(total, bands) : { grade: null, remark: null };
    rows.push({
      studentId: st.id, name: studentName(st), ca1: c1.v, ca2: c2.v, ca, exam: b.v, total,
      grade: g.grade, remark: g.remark, teacherRemark: teacherRemark || null,
    });
  }
  return { rows };
}

export function checkSubmittable(rows) {
  const half = rows.find((r) => {
    const filled = [r.ca1, r.ca2, r.exam].filter((v) => v != null).length;
    return filled > 0 && filled < 3;
  });
  if (half) return `Enter the 1st CA, 2nd CA and exam scores for ${half.name}, or leave all three empty.`;
  if (!rows.some((r) => r.total != null)) return 'Enter scores for at least one student before submitting.';
  return null;
}

export async function writeRows(submissionId, rows) {
  await prisma.$transaction(
    rows.map((r) =>
      prisma.result.upsert({
        where: { submissionId_studentId: { submissionId, studentId: r.studentId } },
        create: { submissionId, studentId: r.studentId, ca1: r.ca1, ca2: r.ca2, ca: r.ca, exam: r.exam, total: r.total, grade: r.grade, remark: r.remark, teacherRemark: r.teacherRemark },
        update: { ca1: r.ca1, ca2: r.ca2, ca: r.ca, exam: r.exam, total: r.total, grade: r.grade, remark: r.remark, teacherRemark: r.teacherRemark },
      })
    )
  );
}