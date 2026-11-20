import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, Hash, Mail, Building2, CheckCircle2, Circle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { agentApi, profileApi, projectApi } from '../services/api.js';
import StatusBadge from '../components/StatusBadge.jsx';

// Only values stored in MongoDB are shown. All panels read live data from the API.
export default function Dashboard() {
  const { student } = useAuth();
  const [profile, setProfile] = useState(null);
  const [projects, setProjects] = useState(null);
  const [latest, setLatest] = useState(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    profileApi.get().then(({ profile }) => setProfile(profile)).catch((e) => setError(e.message));
    agentApi.list({ limit: 1 }).then(({ executions }) => setLatest(executions[0] || null)).catch(() => setLatest(null));
    projectApi.list().then(setProjects).catch((e) => setError(e.message));
  }, []);

  const details = [
    { icon: Hash, label: 'USN', value: student.usn },
    { icon: Mail, label: 'College email', value: student.email },
    { icon: Building2, label: 'Department', value: student.department },
    { icon: GraduationCap, label: 'Semester', value: student.semester },
  ];
  const c = profile?.completion;

  return (
    <>
      <header className="page-head">
        <h1>Welcome, {student.name.split(' ')[0]}</h1>
        <p className="muted">Here is your PathPilot workspace.</p>
      </header>

      {error && <div className="alert error" role="alert">{error}</div>}

      <section className="card">
        <h2>Academic details</h2>
        <dl className="details">
          {details.map(({ icon: Icon, label, value }) => (
            <div key={label}><dt><Icon size={16} /> {label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
        <Link to="/profile" className="btn ghost inline-btn">Edit profile</Link>
      </section>

      {c && (
        <section className="card">
          <div className="between">
            <h2>Profile completion</h2>
            <strong className="pct">{c.percent}%</strong>
          </div>
          <div className="meter" role="progressbar" aria-valuenow={c.percent} aria-valuemin="0" aria-valuemax="100" aria-label="Profile completion"><span style={{ width: `${c.percent}%` }} /></div>
          <ul className="checklist">
            {c.items.map((i) => (
              <li key={i.key} className={i.done ? 'done' : ''}>{i.done ? <CheckCircle2 size={16} /> : <Circle size={16} />} {i.label}</li>
            ))}
          </ul>
          {c.percent < 100 && <Link to="/skills" className="btn primary inline-btn">Complete skills &amp; interests</Link>}
        </section>
      )}

      {profile && (profile.skills.length > 0 || profile.programmingLanguages.length > 0 || profile.interests.length > 0) && (
        <section className="card">
          <h2>Skills overview</h2>
          {profile.skills.length > 0 && <Group title="Technical skills" items={profile.skills.map((s) => `${s.name} · ${s.level}`)} />}
          {profile.programmingLanguages.length > 0 && <Group title="Programming languages" items={profile.programmingLanguages.map((s) => `${s.name} · ${s.level}`)} />}
          {profile.interests.length > 0 && <Group title="Areas of interest" items={profile.interests} />}
          <p className="muted small">Self-declared{profile.assessmentSavedAt ? `, last saved ${new Date(profile.assessmentSavedAt).toLocaleDateString()}` : ''}.</p>
        </section>
      )}

      {latest !== undefined && (
        <section className="card">
          <h2>Latest AI analysis</h2>
          {latest ? (
            <>
              <p className="muted"><Link to={`/mentor?project=${latest.projectId}&execution=${latest.id}`}>{latest.projectTitle}</Link> · v{latest.version} · {new Date(latest.createdAt).toLocaleString()}</p>
              <StatusBadge value={latest.executionStatus} />
            </>
          ) : (
            <>
              <p className="muted">No AI analysis has been run yet.</p>
              <Link to="/mentor" className="btn ghost">Open AI Mentor</Link>
            </>
          )}
        </section>
      )}

      {projects && (
        <section className={`card ${projects.counts.total === 0 ? 'empty' : ''}`}>
          <div className="between">
            <h2>Your projects</h2>
            <Link to="/projects/new" className="btn ghost">New project</Link>
          </div>
          {projects.counts.total === 0 ? (
            <>
              <p className="muted">You haven’t added a project yet. Save a draft or submit your first idea.</p>
              <Link to="/projects/new" className="btn primary">Submit your first project</Link>
            </>
          ) : (
            <>
              <p className="muted">{projects.counts.total} total · {projects.counts.submitted} submitted · {projects.counts.drafts} draft</p>
              <ul className="recent">
                {projects.projects.slice(0, 5).map((p) => (
                  <li key={p.id}>
                    <Link to={`/projects/${p.id}`}>{p.title}</Link>
                    <span className="badges"><StatusBadge value={p.status} />{p.status === 'submitted' && <StatusBadge value={p.analysisStatus} />}</span>
                    <span className="muted small">{new Date(p.updatedAt).toLocaleDateString()}</span>
                  </li>
                ))}
              </ul>
              <Link to="/projects" className="btn ghost inline-btn">View all projects</Link>
            </>
          )}
        </section>
      )}
    </>
  );
}

function Group({ title, items }) {
  return (
    <div className="group">
      <h3>{title}</h3>
      <ul className="tags">{items.map((t) => <li key={t}>{t}</li>)}</ul>
    </div>
  );
}
