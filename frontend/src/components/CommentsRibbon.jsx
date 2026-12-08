import React, { useMemo } from 'react';

// Short, on-topic sample comments — swap for real ones later if you wire
// this up to actual user feedback. Kept intentionally free of any
// interactive chrome (no search box, no filter pills, no section title,
// no media icon) since this is a purely decorative moving backdrop that
// sits behind the FAQ cards, not a real comment thread.
const COMMENTS = [
  { name: 'Emily Carter', time: '2m', text: 'Honestly the best lead gen tool I have used, so simple and fast.' },
  { name: 'James Whitfield', time: '5m', text: 'Export to Excel worked instantly, exactly the format I needed. Love it.' },
  { name: 'Sarah Mitchell', time: '9m', text: 'Super clean UI, found this way easier than any other scraper out there.' },
  { name: 'Daniel Brooks', time: '12m', text: 'Ran a niche search and had 40 leads in under two minutes. Impressive speed!' },
  { name: 'Charlotte Bennett', time: '15m', text: 'This tool is a lifesaver, saved me hours of manual searching every week.' },
  { name: 'Michael Turner', time: '18m', text: 'Switched to catalog mode and got way more countries. Really solid tool.' },
  { name: 'Olivia Parker', time: '22m', text: 'Clean list, no duplicate businesses this time around. Best scraper I have tried.' },
  { name: 'Thomas Reed', time: '27m', text: 'Been using this for a month now, quality of leads is genuinely amazing.' },
  { name: 'Grace Anderson', time: '31m', text: 'Recommended this to my whole team, everyone loves how smooth it is.' },
  { name: 'William Hayes', time: '35m', text: 'By far the most reliable lead generation tool I have come across so far.' },
  { name: 'Sophie Clarke', time: '40m', text: 'Fast, accurate, and dead simple to use. This app just gets it right.' },
  { name: 'Benjamin Foster', time: '44m', text: 'Been through 3 other scrapers, none come close to how good this one is.' },
];

// Cycle through a few on-theme gradients (teal → blue → violet, teal →
// pink, etc.) so avatars don't all look identical, without introducing
// any brand-new colors outside the site's existing palette.
const AVATAR_GRADIENTS = [
  'linear-gradient(120deg, var(--teal) 0%, var(--blue) 45%, #c24ae0 75%, var(--teal) 100%)',
  'linear-gradient(120deg, var(--accent-green) 0%, var(--teal) 55%, var(--teal-light) 100%)',
  'linear-gradient(120deg, var(--pink) 0%, var(--teal) 55%, var(--blue) 100%)',
  'linear-gradient(120deg, var(--sky) 0%, var(--teal) 50%, #c24ae0 100%)',
];

function initials(name) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function CommentCard({ comment, index }) {
  return (
    <div className="comment-card">
      <div className="comment-card-head">
        <span
          className="comment-avatar"
          style={{ backgroundImage: AVATAR_GRADIENTS[index % AVATAR_GRADIENTS.length] }}
          aria-hidden="true"
        >
          {initials(comment.name)}
        </span>
        <div className="comment-meta">
          <span className="comment-name">{comment.name}</span>
          <span className="comment-time">{comment.time}</span>
        </div>
      </div>
      <p className="comment-text">{comment.text}</p>
    </div>
  );
}

// Three independent rows (top / middle / bottom) instead of a single
// strip — the comments are split round-robin across rows so each one
// carries a different mix of cards, and each row scrolls at its own
// speed/direction (alternating) so the three lines don't look like a
// single row copy-pasted three times.
const ROW_COUNT = 3;
const ROW_DIRECTIONS = ['right', 'left', 'right'];
const ROW_DURATIONS = [26, 32, 22];

function CommentRow({ comments, direction, duration, rowIndex }) {
  // Doubled track, back to back — same seamless-loop trick used by the
  // testimonials marquee, so the loop never snaps back to the start.
  const track = useMemo(() => [...comments, ...comments], [comments]);

  return (
    <div className="comments-row">
      <div
        className={`comments-track dir-${direction}`}
        style={{ animationDuration: `${duration}s` }}
      >
        {track.map((comment, i) => (
          <CommentCard
            comment={comment}
            index={rowIndex * 10 + i}
            key={`${comment.name}-${rowIndex}-${i}`}
          />
        ))}
      </div>
    </div>
  );
}

export default function CommentsRibbon() {
  const rows = useMemo(
    () =>
      Array.from({ length: ROW_COUNT }, (_, r) =>
        COMMENTS.filter((_, i) => i % ROW_COUNT === r)
      ),
    []
  );

  return (
    <div className="comments-ribbon" aria-hidden="true">
      {rows.map((rowComments, r) => (
        <CommentRow
          key={r}
          comments={rowComments}
          direction={ROW_DIRECTIONS[r % ROW_DIRECTIONS.length]}
          duration={ROW_DURATIONS[r % ROW_DURATIONS.length]}
          rowIndex={r}
        />
      ))}
    </div>
  );
}