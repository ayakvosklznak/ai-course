'use client';

import { useState } from 'react';

export default function CopyBlock({ text, label }: { text: string; label: string }) {
  const [note, setNote] = useState('скопировать');

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setNote('скопировано');
    } catch {
      setNote('не удалось');
    }

    setTimeout(() => setNote('скопировать'), 1400);
  }

  return (
    <div className="copy-block">
      <textarea className="admin-letter" readOnly rows={7} defaultValue={text} aria-label={label} />
      <button className="btn" type="button" onClick={copy}>
        {note}
      </button>
    </div>
  );
}
