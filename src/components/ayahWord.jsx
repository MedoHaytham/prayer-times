import React, { memo } from 'react';

// حالة الكلمة: read (اتقرت) / current (بتتقرا دلوقتي) / next (لسه) / idle (مفيش تشغيل)
const AyahWord = memo(({ text, state, wordRef }) => (
  <span
    ref={wordRef}
    className={`word ${state}`}
    style={{ '--p': '0%' }}
  >
    {text}
  </span>
));

export default AyahWord;
