import { FamilyBar, FamilyFooter, goToLogin } from '@killerkc12/shared';

// Public page for signed-out visitors. Sign-in goes through auth.killerkc12.in.

const features = [
  ['🔁', 'Your split, in order', "Chest & triceps, back & biceps, legs, shoulders & core, cardio and rest days, one after another. Skip a day and the same workout is waiting tomorrow."],
  ['⚡', 'Log a set in a tap', "Weight and reps are filled in from last time, so most sets are one tap. Last session's numbers sit right above."],
  ['✅', 'How-to and form checks', 'Step-by-step instructions and a form checklist for every exercise in the plan.'],
  ['📈', 'Progress you can see', 'Best weight, estimated one-rep max, volume and reps over time for each lift, plus your body weight trend.'],
  ['🧾', 'A weekly report', "Workouts done and skipped, sets, total volume and the week's personal bests, compared with last week."],
  ['📶', 'Works without signal', 'Gym basement with no network? Keep logging. Everything syncs when you are back online.'],
];

// Also in index.html (static copy for search engines and the FAQ structured data): keep in step.
export const faqs = [
  ['Is Kasrat free?', 'Yes. Kasrat is free to use, with no ads. Sign in with Google and start logging.'],
  ['Does it work without internet?', 'Yes. Install it on your phone from the browser and keep logging sets in a gym with no signal. Everything syncs when you are back online.'],
  ['Can I change the workout plan?', 'Yes. It starts with a 7-day body-part split (chest & triceps, back & biceps, legs, shoulders & core, cardio and rest days), and you can add, remove, reorder or rename exercises and days.'],
  ['Can I share my workout?', 'Yes. After a workout, share a picture of it, with your stats, sets and personal bests and an optional gym photo, to Instagram, WhatsApp or X.'],
  ['What does Kasrat mean?', 'Kasrat (कसरत) is the Hindi and Urdu word for exercise.'],
];

const day = [
  ['Flat barbell bench press', '4 × 6–10', '60×10, 60×9, 62.5×8, 62.5×7'],
  ['Incline dumbbell press', '3 × 8–12', '22×12, 22×11, 22×10'],
  ['Triceps rope pushdown', '3 × 10–15', '25×15, 27.5×12, 27.5×11'],
];

export default function Landing() {
  return (
    <div className="landing">
      <FamilyBar current="fittrack" maxWidth={1040} gutter="max(4vw, 16px)" />
      <nav className="landing-nav">
        <span className="brand"><span className="mark" aria-hidden>KS</span>Kasrat</span>
        <button onClick={goToLogin}>Sign in</button>
      </nav>

      <header className="hero">
        <div>
          <p className="eyebrow">Gym log &amp; workout summary · Free · Works offline</p>
          <h1>Your gym split, set by set, in your pocket</h1>
          <p className="lead">
            Kasrat tells you today's workout, remembers what you lifted last time, and shows whether you're getting
            stronger. No spreadsheets at the gym.
          </p>
          <button className="primary" onClick={goToLogin}>Start tracking, free →</button>
        </div>
        <div className="card demo" aria-label="Example: today's workout">
          <p className="eyebrow">Day 1 · Today</p>
          <h2>Chest &amp; Triceps</h2>
          {day.map(([n, target, last]) => (
            <div key={n} className="demo-row">
              <div><strong>{n}</strong><span className="target"> {target}</span></div>
              <p className="last">Last time: {last}</p>
            </div>
          ))}
        </div>
      </header>

      <section className="features" aria-label="Features">
        {features.map(([icon, title, text]) => (
          <div className="card" key={title}>
            <p className="icon" aria-hidden>{icon}</p>
            <h3>{title}</h3>
            <p className="muted">{text}</p>
          </div>
        ))}
      </section>

      <section className="how">
        <h2>How it works</h2>
        <ol>
          <li><strong>Sign in with Google.</strong> One free account for every killerkc12.in app.</li>
          <li><strong>Open Today.</strong> Say yes to today's workout, or move it to tomorrow.</li>
          <li><strong>Log your sets.</strong> Check Progress and the weekly report as the weeks add up.</li>
        </ol>
        <button className="primary" onClick={goToLogin}>Get started</button>
      </section>

      <section className="faq">
        <h2>Questions</h2>
        {faqs.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p className="muted">{a}</p>
          </details>
        ))}
      </section>

      <FamilyFooter maxWidth={1040} gutter="max(4vw, 16px)" note="Privacy-friendly analytics (PostHog) to count visits. No ads." />
    </div>
  );
}
