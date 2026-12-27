'use client';
/* Adventure (NGL-04): staged flow — math/pattern/word/logic stages, lives,
   per-stage submit through /stage, word/logic stages use live action feedback. */
import { faNum } from '../../../utils/fa.js';
import { Games } from './games.jsx';

export default function AdventureGame({ s }) {
  const ses = s.session || {};
  const view = ses.view || {};
  const stageType = guessType(view);
  const Game = Games[stageType];

  /* stage submit wrapper handed to sub-games: they call s.submit(answer) —
     we intercept via a proxied session object. */
  const stageSession = {
    ...s,
    submit: (answer = {}) => s.submit(answer, ses.stageIndex ?? 0),
  };

  if (!Game) return <div className="lg-error">مرحلهٔ ناشناخته در ماجراجویی.</div>;
  if (s.stageMsg) return (
    <div className="lg-center lg-rise">
      <div className="lg-stage-msg">{s.stageMsg}</div>
      <p className="lg-sub">ادامهٔ مرحله…</p>
    </div>
  );

  /* For math/pattern stages the sub-game renders its own submit button.
     For word/logic the sub-game auto-submits on solved/lost — proxied above. */
  return (
    <div>
      <div className="lg-adv-head lg-rise">
        <span className="lg-chip live">مرحله {faNum((ses.stageIndex ?? 0) + 1)} از {faNum(ses.total ?? 4)}</span>
        <span className="lg-chip" style={{ color: 'var(--lg-red)', borderColor: 'rgba(251,113,133,.5)' }}>
          {'❤'.repeat(Math.max(0, ses.lives ?? 0)) || 'بدون جان'}
        </span>
        <span className="lg-chip score">+{faNum(ses.stagePoints ?? 40)} هر مرحله</span>
      </div>
      <p className="lg-sub" style={{ marginBottom: 12 }}>
        {stageType === 'word' && 'کلمه را با حرف‌زدن کشف کن؛ هر اشتباه یک جان می‌سوزاند.'}
        {stageType === 'logic' && 'کد را حدس بزن؛ هر مرحلهٔ ناموفق یک جان می‌سوزاند.'}
        {stageType === 'math' && 'مسئله‌ها را حل کن — پاسخ درست یعنی عبور از مرحله.'}
        {stageType === 'pattern' && 'الگو را پیدا کن تا مرحله تمام شود.'}
      </p>
      <Game s={stageSession} />
    </div>
  );
}

/* math/pattern stage views don't carry a `type` field — infer from shape */
function guessType(view) {
  if (view.problems) return 'math';
  if (view.questions) return 'pattern';
  if (view.alphabet) return 'word';
  if (view.colors != null) return 'logic';
  return null;
}
