import { Compass } from 'lucide-react';

// Illustration: the stages PathPilot guides a project through. Purely decorative, no data.
function JourneyArt() {
  const stages = ['Idea', 'Scope', 'Plan', 'Build', 'Document'];
  return (
    <svg viewBox="0 0 420 300" className="journey" role="img" aria-label="A path through five project stages">
      <path d="M30 240 C 110 240, 90 150, 170 150 S 250 80, 330 80 S 390 60, 395 40" fill="none" stroke="#7890A5" strokeWidth="2" strokeDasharray="5 6" />
      {[[30, 240], [120, 190], [200, 140], [290, 90], [395, 40]].map(([x, y], i) => (
        <g key={stages[i]}>
          <circle cx={x} cy={y} r={i === 0 ? 8 : 6} fill={i === 0 ? '#DCE4EC' : '#172D3D'} stroke="#DCE4EC" strokeWidth="2" />
          <text x={x} y={y + 26} textAnchor="middle" fill="#DCE4EC" fontSize="13" fontFamily="Inter, sans-serif">{stages[i]}</text>
        </g>
      ))}
    </svg>
  );
}

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="auth">
      <section className="auth-brand">
        <span className="brand"><Compass size={26} /> PathPilot</span>
        <div>
          <h1>Your academic project journey, guided intelligently.</h1>
          <JourneyArt />
        </div>
        <p className="muted-on-dark">AI-Based Multi-Agent Academic Project Mentoring System</p>
      </section>
      <section className="auth-form">
        <div className="auth-card">
          <h2>{title}</h2>
          <p className="subtitle">{subtitle}</p>
          {children}
        </div>
      </section>
    </div>
  );
}
