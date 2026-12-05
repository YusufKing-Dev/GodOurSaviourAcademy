import Link from 'next/link';

export const metadata = { title: 'Portal login', robots: { index: false } };

// Entry point for teachers and pupils/students. The administrator signs in
// through a private address that is deliberately not linked anywhere.
export default function LoginHub() {
  return (
    <main className="section section-light">
      <div className="container">
        <div className="section-head">
          <h1>Portal login</h1>
          <p className="lead">Choose how you want to sign in.</p>
        </div>
        <div className="grid g2" style={{ maxWidth: 760 }}>
          <Link href="/student/login" className="card login-tile">
            <h3>Pupils and students</h3>
            <p className="muted">Log in with your admission number to see your class materials, attendance, results and exams.</p>
            <span className="btn btn-primary btn-small">Student login</span>
          </Link>
          <Link href="/teacher/login" className="card login-tile">
            <h3>Teachers</h3>
            <p className="muted">Take attendance, upload learning materials and submit results for your assigned classes.</p>
            <span className="btn btn-primary btn-small">Teacher login</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
