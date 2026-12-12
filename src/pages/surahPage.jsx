import axios from 'axios';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import AudioBar from '../components/audioBar';
import AyahWord from '../components/ayahWord';
import { toast } from 'react-toastify';

const BASMALA = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';
const RECITER_ID = 7; // مشاري العفاسي (Quran.com) - بيدعم توقيت كل كلمة
const QURAN_COM = 'https://api.quran.com/api/v4';

// بنشيل التشكيل عشان نعرف لو أول آية هي البسملة نفسها (الفاتحة)
const stripDiacritics = (text = '') => text.replace(/[ً-ٰٟۖ-ۭـ]/g, '');

// بيرجع الكلمات كلها مرتبة ومعاها وقت البداية والنهاية (ms) من ملف الصوت
async function fetchTimedSurah(surahNumber, signal) {
  const [recitation, firstPage] = await Promise.all([
    axios.get(`${QURAN_COM}/chapter_recitations/${RECITER_ID}/${surahNumber}`, { params: { segments: true }, signal }),
    axios.get(`${QURAN_COM}/verses/by_chapter/${surahNumber}`, {
      params: { words: true, word_fields: 'text_uthmani', per_page: 50, page: 1 },
      signal,
    }),
  ]);

  let verses = firstPage.data.verses;
  const totalPages = firstPage.data.pagination?.total_pages || 1;
  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        axios.get(`${QURAN_COM}/verses/by_chapter/${surahNumber}`, {
          params: { words: true, word_fields: 'text_uthmani', per_page: 50, page: i + 2 },
          signal,
        })
      )
    );
    verses = verses.concat(...rest.map((r) => r.data.verses));
  }

  const audioFile = recitation.data.audio_file;
  const timestamps = audioFile.timestamps || [];
  const timingByVerse = new Map(timestamps.map((t) => [t.verse_key, t]));

  const words = [];
  const verseList = [];

  for (const verse of verses) {
    const timing = timingByVerse.get(verse.verse_key);
    const verseWords = verse.words.filter((w) => w.char_type_name === 'word');
    const verseNumber = verse.verse_number;

    // segment = [رقم الكلمة, بداية, نهاية] (ممكن يبقى فيه عنصر زيادة في الأول)
    const segs = (timing?.segments || []).map((s) => ({
      pos: s[s.length - 3],
      start: s[s.length - 2],
      end: s[s.length - 1],
    }));

    const from = timing?.timestamp_from ?? 0;
    const to = timing?.timestamp_to ?? from;
    const segByPos = new Map(segs.map((s) => [s.pos, s]));
    const complete = verseWords.every((w) => segByPos.has(w.position));

    verseList.push({ number: verseNumber, count: verseWords.length });

    verseWords.forEach((w, i) => {
      let start;
      let end;
      if (complete) {
        ({ start, end } = segByPos.get(w.position));
      } else {
        // لو التوقيت ناقص بنقسّم زمن الآية على كلماتها بالتساوي
        const step = (to - from) / Math.max(1, verseWords.length);
        start = from + step * i;
        end = start + step;
      }
      words.push({
        verse: verseNumber,
        text: w.text_uthmani || w.text,
        start,
        end,
        lastInVerse: i === verseWords.length - 1,
      });
    });
  }

  words.sort((a, b) => a.start - b.start || a.verse - b.verse);

  return { audio: audioFile.audio_url, words, verses: verseList };
}

const SurahPage = () => {

  const { num } = useParams();
  const navigate = useNavigate();
  const surahNumber = Number(num);
  const isValid = Number.isInteger(surahNumber) && surahNumber >= 1 && surahNumber <= 114;

  // الوضع العادي (من غير توقيت)
  const [ayat, setAyat] = useState([]);
  const [audio, setAudio] = useState('');
  // الوضع المتزامن مع الصوت
  const [timed, setTimed] = useState(null);

  const [started, setStarted] = useState(false);
  const [activeWord, setActiveWord] = useState(-1);
  const wordRefs = useRef([]);
  const activeRef = useRef(-1);

  useEffect(() => {
    if (!isValid) return;

    const controller = new AbortController();

    // نفضّي السورة القديمة ونرجع لأعلى الصفحة لما المستخدم ينتقل لسورة تانية
    setAyat([]);
    setAudio('');
    setTimed(null);
    setStarted(false);
    setActiveWord(-1);
    activeRef.current = -1;
    wordRefs.current = [];
    window.scrollTo(0, 0);

    async function fetchFallback() {
      let response = await axios.get(`https://quranapi.pages.dev/api/${surahNumber}.json`, { signal: controller.signal });
      setAyat(response.data.arabic1 || []);
      setAudio(response.data.audio?.["1"]?.url || '');
    }

    async function fetchAyat() {
      try {
        const data = await fetchTimedSurah(surahNumber, controller.signal);
        if (!data.words.length || !data.audio) throw new Error('no timing data');
        setTimed(data);
        setAudio(data.audio);
      } catch (error) {
        if (axios.isCancel(error)) return;
        // لو خدمة التوقيت مش متاحة نرجع للعرض العادي بدل ما الصفحة تفضل فاضية
        try {
          await fetchFallback();
        } catch (err) {
          if (axios.isCancel(err)) return;
          toast.error('Error on fetchAyat: ' + err.message, { toastId: 'ayat-error' });
        }
      }
    }

    fetchAyat();

    return () => controller.abort();
  },[surahNumber, isValid]);

  const words = timed?.words;

  // بيتنده عليه كل فريم من الـ AudioBar بوقت الصوت الحالي
  const handleTime = useCallback((ms) => {
    if (!words) return;

    // آخر كلمة بدأت (binary search)
    let lo = 0;
    let hi = words.length - 1;
    let idx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (words[mid].start <= ms) {
        idx = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }

    if (idx >= 0) {
      const w = words[idx];
      const pct = Math.max(0, Math.min(1, (ms - w.start) / Math.max(1, w.end - w.start)));
      // تعبئة الكلمة الحالية مباشرة على الـ DOM من غير re-render
      wordRefs.current[idx]?.style.setProperty('--p', `${(pct * 100).toFixed(1)}%`);
    }

    if (idx !== activeRef.current) {
      activeRef.current = idx;
      setActiveWord(idx);
    }
  }, [words]);

  const handlePlayingChange = useCallback((playing) => {
    if (playing) setStarted(true);
  }, []);

  // نمشي مع القارئ: لما الآية تتغير نسكرول عليها
  const activeVerse = activeWord >= 0 && words ? words[activeWord].verse : null;
  useEffect(() => {
    if (!started || activeVerse === null) return;
    const el = document.getElementById(`verse-${activeVerse}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeVerse, started]);

  // الكلمات متجمعة في آيات
  const verseGroups = useMemo(() => {
    if (!timed) return [];
    const groups = new Map();
    timed.words.forEach((w, i) => {
      if (!groups.has(w.verse)) groups.set(w.verse, []);
      groups.get(w.verse).push({ ...w, index: i });
    });
    return [...groups.entries()].sort((a, b) => a[0] - b[0]);
  }, [timed]);

  if (!isValid) return <Navigate to="/quran" replace />;

  // التوبة (9) من غير بسملة، والفاتحة (1) البسملة فيها آية أولى فمنكررهاش
  const firstAyaText = timed ? timed.words[0]?.text : ayat[0];
  const firstAyaIsBasmala = stripDiacritics(firstAyaText).startsWith('بسم الله');
  const showBasmala = surahNumber !== 9 && !(surahNumber === 1 && firstAyaIsBasmala);

  const wordState = (i) => {
    if (!started) return 'idle';
    if (i < activeWord) return 'read';
    if (i === activeWord) return 'current';
    return 'next';
  };

  return (
    <section className='surah'>
      <AudioBar audio={audio} onTime={handleTime} onPlayingChange={handlePlayingChange} />
      <div className='container next-prev'>
        { surahNumber > 1 && <button className='btn prev-btn' onClick={() => navigate(`/quran/surah/${surahNumber - 1}`)}>السابق</button>}
        { surahNumber < 114 && <button className='btn next-btn' onClick={() => navigate(`/quran/surah/${surahNumber + 1}`)} >التالي</button>}
      </div>
      <div className='container ayat-container'>
        { showBasmala && <h1 className={`ayaText first${timed && started ? ' basmala-read' : ''}`}>{BASMALA}</h1> }
        <div className='ayat'>
          {timed
            ? verseGroups.map(([verseNumber, verseWords]) => {
                const lastIndex = verseWords[verseWords.length - 1].index;
                return (
                  <h2 className='ayaText' key={verseNumber} id={`verse-${verseNumber}`}>
                    {verseWords.map((w) => (
                      <React.Fragment key={w.index}>
                        <AyahWord
                          text={w.text}
                          state={wordState(w.index)}
                          wordRef={(el) => { wordRefs.current[w.index] = el; }}
                        />{' '}
                      </React.Fragment>
                    ))}
                    <span className={`aya-num${started && activeWord < lastIndex ? ' dim' : ''}`}>{verseNumber}</span>
                  </h2>
                );
              })
            : ayat.map((a, index) => (
                <h2 className='ayaText' key={index}>{a}<span className='aya-num'>{index + 1}</span></h2>
              ))
          }
        </div>
      </div>
    </section>
  );
}

export default SurahPage;
