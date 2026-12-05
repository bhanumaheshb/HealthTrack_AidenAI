import { Check, Heart, Leaf, Plus } from 'lucide-react';

export function CheckInCard({ loggedToday, onLog }: { loggedToday: boolean; onLog: () => void }) {
  return (
    <aside className="checkin-card">
      <div className="checkin-top">
        <span className="checkin-label">
          <span />A MOMENT FOR YOU
        </span>
        <span className="leaf-badge">
          <Leaf size={19} />
        </span>
      </div>
      <div className="wellness-art" aria-hidden="true">
        <div className="wellness-circle circle-outer" />
        <div className="wellness-circle circle-middle" />
        <div className="wellness-circle circle-inner">
          <Heart size={36} strokeWidth={1.4} />
        </div>
        <svg viewBox="0 0 280 80">
          <path d="M0 45h60c10 0 9-12 16-12s8 20 15 20 12-42 20-42 9 60 18 60 10-31 18-31 8 8 16 8h117" />
        </svg>
        <span className="art-spark spark-one">✧</span>
        <span className="art-spark spark-two">✧</span>
      </div>
      <h2>{loggedToday ? 'You showed up for you.' : 'How are you feeling today?'}</h2>
      <p>
        {loggedToday
          ? 'Your check-in is saved. You can add another entry whenever something changes.'
          : 'Take a moment to check in. Your future self will thank you.'}
      </p>
      <button className="button primary checkin-button" onClick={() => onLog()}>
        <Plus size={17} />
        {loggedToday ? 'Add another entry' : 'Log how you feel'}
      </button>
      <span className="checkin-foot">
        <Check size={13} />A minute today. More clarity tomorrow.
      </span>
    </aside>
  );
}
