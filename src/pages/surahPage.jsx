import axios from 'axios';
import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import AudioBar from '../components/audioBar';
import { toast } from 'react-toastify';

const BASMALA = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';

// بنشيل التشكيل عشان نعرف لو أول آية هي البسملة نفسها (الفاتحة)
const stripDiacritics = (text = '') => text.replace(/[ً-ٰٟۖ-ۭـ]/g, '');

const SurahPage = () => {

  const { num } = useParams();
  const navigate = useNavigate();
  const surahNumber = Number(num);
  const isValid = Number.isInteger(surahNumber) && surahNumber >= 1 && surahNumber <= 114;

  const [ayat, setAyat] = useState([]);
  const [audio, setAudio] = useState('');

  useEffect(() => {
    if (!isValid) return;

    const controller = new AbortController();

    // نفضّي السورة القديمة ونرجع لأعلى الصفحة لما المستخدم ينتقل لسورة تانية
    setAyat([]);
    setAudio('');
    window.scrollTo(0, 0);

    async function fetchAyat() {
      try{
        let response = await axios.get(`https://quranapi.pages.dev/api/${surahNumber}.json`, { signal: controller.signal });
        setAyat(response.data.arabic1 || []);
        setAudio(response.data.audio?.["1"]?.url || '');
      } catch(error) {
        if (axios.isCancel(error)) return;
        toast.error('Error on fetchAyat: ' + error.message, { toastId: 'ayat-error' });
      }
    }

    fetchAyat();

    return () => controller.abort();
  },[surahNumber, isValid]);

  if (!isValid) return <Navigate to="/quran" replace />;

  // التوبة (9) من غير بسملة، والفاتحة (1) البسملة فيها آية أولى فمنكررهاش
  const firstAyaIsBasmala = stripDiacritics(ayat[0]).startsWith('بسم الله');
  const showBasmala = surahNumber !== 9 && !(surahNumber === 1 && firstAyaIsBasmala);

  return (
    <section className='surah'>
      <AudioBar audio={audio} />
      <div className='container next-prev'>
        { surahNumber > 1 && <button className='btn prev-btn' onClick={() => navigate(`/quran/surah/${surahNumber - 1}`)}>السابق</button>}
        { surahNumber < 114 && <button className='btn next-btn' onClick={() => navigate(`/quran/surah/${surahNumber + 1}`)} >التالي</button>}
      </div>
      <div className='container ayat-container'>
        { showBasmala && <h1 className='ayaText first'>{BASMALA}</h1> }
        <div className='ayat'>
          {
            ayat.map((a, index) => (
              <h2 className='ayaText' key={index}>{a}<span className='aya-num'>{index + 1}</span></h2>
            ))
          }

        </div>
      </div>
    </section>
  );
}

export default SurahPage;
