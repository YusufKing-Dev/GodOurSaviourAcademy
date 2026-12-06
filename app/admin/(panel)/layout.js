import DashShell from '@/components/DashShell';
import CurrentTerm from '@/components/CurrentTerm';
import BranchSelector from '@/components/BranchSelector';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import { adminScope, byBranch, byClassBranch } from '@/lib/branch';
import { logoutAction } from '@/lib/actions/auth';

export default async function AdminLayout({ children }) {
  const user = await requireUser('ADMIN');
  const scope = await adminScope();
  const [s, pendingResults, pendingApps, unread] = await Promise.all([
    getSettings(),
    prisma.resultSubmission.count({ where: { status: 'PENDING', ...byClassBranch(scope) } }),
    prisma.application.count({ where: { status: 'PENDING', ...byBranch(scope) } }),
    prisma.contactMessage.count({ where: { isRead: false } }),
  ]);
  const nav = [
    { href: '/admin', label: 'Dashboard' },
    { href: '/admin/students', label: 'Students' },
    { href: '/admin/teachers', label: 'Teachers' },
    { href: '/admin/classes', label: 'Classes' },
    { href: '/admin/subjects', label: 'Subjects' },
    { href: '/admin/attendance', label: 'Student attendance' },
    { href: '/admin/teacher-attendance', label: 'Teacher attendance' },
    { href: '/admin/library', label: 'E-Library' },
    { href: '/admin/results', label: 'Results', badge: pendingResults || null },
    { href: '/admin/cbt', label: 'CBT exams' },
    { href: '/admin/fees', label: 'School fees' },
    { href: '/admin/payments', label: 'Payments' },
    { href: '/admin/sessions', label: 'Session and term' },
    { href: '/admin/grading', label: 'Grading' },
    { href: '/admin/traits', label: 'Report traits' },
    { href: '/admin/branches', label: 'Branches and levels' },
    { href: '/admin/applications', label: 'Applications', badge: pendingApps || null },
    { href: '/admin/messages', label: 'Messages', badge: unread || null },
    { href: '/admin/announcements', label: 'Announcements' },
    { href: '/admin/gallery', label: 'Gallery' },
    { href: '/admin/vocational', label: 'Vocational' },
    { href: '/admin/content', label: 'Website content' },
    { href: '/admin/audit', label: 'Activity log' },
  ];
  return (
    <DashShell roleLabel="Administrator" home="/admin" nav={nav} userName={user.username} logo={s.logo} name={s.schoolName}
      logout={logoutAction.bind(null, 'ADMIN')}
      topExtra={<><BranchSelector branches={scope.branches} value={scope.branchId} /><CurrentTerm /></>}>
      {children}
    </DashShell>
  );
}
