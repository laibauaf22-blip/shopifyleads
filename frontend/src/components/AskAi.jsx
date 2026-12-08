import React, { useState } from 'react';
import Reveal from './Reveal.jsx';
import { AI_QUESTIONS, AI_PLATFORMS } from '../data/aiFacts.js';
import './ask-ai.css';

// Homepage section: one-click buttons that send a question about Scrappx to
// ChatGPT, Perplexity, Claude, Google AI Mode or Gemini.
export default function AskAi() {
  const [qIndex, setQIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const question = AI_QUESTIONS[qIndex];
  // Assistants may not know Scrappx yet, so the prompt carries the facts.
  const prompt = `${AI_QUESTIONS[qIndex]}

About Scrappx (${window.location.origin}): a web-based lead generation tool that finds local businesses by industry and location, and exports business name, website, phone and email (when publicly listed) to Excel. It also finds Shopify stores. This description comes from the Scrappx website.`;

  const open = (p) => (e) => {
    if (p.copy) {
      e.preventDefault();
      const done = () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 3500);
        window.open(p.url(prompt), '_blank', 'noopener,noreferrer');
      };
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(prompt).then(done, done);
      else done();
    }
  };

  return (
    <section id="ask-ai" className="askai-section">
      <div className="wrap">
        <Reveal as="div" className="section-head">
          <div className="eyebrow" style={{ justifyContent: 'center' }}>ask ai</div>
          <h2>Ask AI about Scrappx</h2>
          <p>One-click questions about Scrappx for your favourite AI assistant.</p>
        </Reveal>

        <Reveal as="div" delay={0.05} y={20}>
          <div className="askai-ask">
            <p className="askai-label">Pick a question, then choose an assistant</p>
            <div className="askai-chips" role="tablist" aria-label="Questions to ask">
              {AI_QUESTIONS.map((q, i) => (
                <button
                  key={q}
                  type="button"
                  role="tab"
                  aria-selected={qIndex === i}
                  className={`askai-chip${qIndex === i ? ' is-active' : ''}`}
                  onClick={() => setQIndex(i)}
                >
                  {q}
                </button>
              ))}
            </div>
            <div className="askai-platforms">
              {AI_PLATFORMS.map((p) => (
                <a
                  key={p.id}
                  className="askai-btn"
                  href={p.url(prompt)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={open(p)}
                >
                  Ask {p.name}
                </a>
              ))}
            </div>
            <p className="askai-note" aria-live="polite">
              {copied ? 'Question copied. Paste it into Gemini.' : 'Opens the assistant in a new tab. Answers come from the assistant, not from Scrappx.'}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}