import React, { useEffect, useState, useRef } from 'react';
import Prayer from '../components/prayer';
import axios from 'axios';
import { toast } from 'react-toastify';

const CITIES = [
  {name: 'القاهرة', value: 'Cairo'},
  {name: 'الجيزة', value: 'Giza'},
  {name: 'الاسكندرية', value: 'Alexandria'},
  {name: 'أسوان', value: 'Aswan'},
  {name: 'أسيوط', value: 'Assiut'},
  {name: 'الأقصر', value: 'Luxor'},
  {name: 'الإسماعيلية', value: 'Ismailia'},
  {name: 'البحيرة', value: 'Beheira'},
  {name: 'الدقهلية', value: 'Dakahlia'},
  {name: 'السويس', value: 'Suez'},
  {name: 'الفيوم', value: 'Fayoum'},
  {name: 'المنصورة', value: 'Mansoura'},
  {name: 'المنيا', value: 'Minya'},
  {name: 'بني سويف', value: 'Beni Suef'},
  {name: 'بورسعيد', value: 'Port Said'},
  {name: 'جنوب سيناء', value: 'South Sinai'},
  {name: 'سوهاج', value: 'Sohag'},
  {name: 'قنا', value: 'Qena'},
  {name: 'كفر الشيخ', value: 'Kafr El Sheikh'},
  {name: 'مطروح', value: 'Matrouh'},
];

const PRAYERS = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

const PRAYER_IN_ARABIC = {
  Fajr: 'الفجر',
  Sunrise: 'الشروق',
  Dhuhr: 'الظهر',
  Asr: 'العصر',
  Maghrib: 'المغرب',
  Isha: 'العشاء',
};

// الشروق مش صلاة، فمفيش أذان عنده
const ADHAN_PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

const pad = (n) => String(n).padStart(2, '0');

function formatDate(date) {
  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;
}

function getDateToday() {
  return formatDate(new Date());
}

function getDateTomorrow() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return formatDate(d);
}

// الـ API ممكن يرجع "05:12" أو "05:12 (EET)" فبناخد الساعة والدقيقة بس
function parseTime(timeStr, dayOffset = 0) {
  const match = /(\d{1,2}):(\d{2})/.exec(timeStr || '');
  if (!match) return null;
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(+match[1], +match[2], 0, 0);
  return d;
}

function formatCountdown(diffMs) {
  const total = Math.max(0, Math.floor(diffMs / 1000));
  const hh = pad(Math.floor(total / 3600));
  const mm = pad(Math.floor((total % 3600) / 60));
  const ss = pad(total % 60);
  return `${hh}h : ${mm}m : ${ss}s`;
}

async function fetchDay(date, city, signal) {
  const result = await axios.get(
    `https://api.aladhan.com/v1/timingsByAddress/${date}`,
    { params: { address: `${city},Eg`, method: 5 }, signal }
  );
  return result.data.data;
}

function convertTo12(time24) {
  const parsed = parseTime(time24);
  if (!parsed) return '00:00';
  return parsed.toLocaleString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

const PrayerTimes = () => {

  const [city, setCity] = useState('Cairo');
  const [today, setToday] = useState(getDateToday);
  const [date, setDate] = useState('');
  const [timings, setTimings] = useState({});
  const [tomorrowFajr, setTomorrowFajr] = useState('');
  const [higri, setHigri] = useState('');
  const [nextPrayer, setNextPrayer] = useState('');
  const [countdown, setCountdown] = useState('');
  const adhanAudio = useRef(null);
  const lastTick = useRef(null);

  // بنجيب مواقيت النهارده + فجر بكرة مرة واحدة (بدل طلب كل ثانية)
  // وبنعيد الجلب لما المدينة تتغير أو اليوم يتغير
  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const [todayData, tomorrowData] = await Promise.all([
          fetchDay(today, city, controller.signal),
          fetchDay(getDateTomorrow(), city, controller.signal),
        ]);

        setTimings(todayData.timings);
        setDate(today);
        setHigri(todayData.date.hijri.date);
        setTomorrowFajr(tomorrowData.timings.Fajr);
      } catch (error) {
        if (axios.isCancel(error)) return;
        toast.error('Error fetching timings: ' + error.message, { toastId: 'timings-error' });
      }
    }

    load();

    return () => controller.abort();
  }, [city, today]);

  useEffect(() => {
    if (!timings.Fajr) return;

    const tick = () => {
      const now = new Date();

      // لو اليوم اتغير (عدّى منتصف الليل) نعيد الجلب
      const currentDay = formatDate(now);
      setToday((prev) => (prev === currentDay ? prev : currentDay));

      // المواقيت اللي معانا لسه بتاعة يوم قديم: نستنى الجلب الجديد
      if (date !== currentDay) return;

      // أذان: بنشغله لو وقت الصلاة اتعدّى بين آخر تيك والتيك الحالي
      // (بيشتغل صح حتى لو المتصفح بطّأ الـ interval وهو في الخلفية)
      const prev = lastTick.current;
      lastTick.current = now;
      if (prev) {
        for (const p of ADHAN_PRAYERS) {
          const t = parseTime(timings[p]);
          if (t && prev < t && t <= now && now - t < 2 * 60 * 1000 && adhanAudio.current) {
            adhanAudio.current.currentTime = 0;
            adhanAudio.current.play().catch(() => {
              toast.info('اضغط في أي مكان في الصفحة لتفعيل الأذان', { toastId: 'adhan-blocked' });
            });
            break;
          }
        }
      }

      // الصلاة القادمة
      for (const p of PRAYERS) {
        const t = parseTime(timings[p]);
        if (t && t > now) {
          setNextPrayer(PRAYER_IN_ARABIC[p]);
          setCountdown(formatCountdown(t - now));
          return;
        }
      }

      // كل صلوات النهارده عدّت: الصلاة القادمة فجر بكرة
      const fajrTomorrow = parseTime(tomorrowFajr, 1);
      if (fajrTomorrow) {
        setNextPrayer('الفجر (غدًا)');
        setCountdown(formatCountdown(fajrTomorrow - now));
      }
    };

    tick();
    const interval = setInterval(tick, 1000);

    return () => clearInterval(interval);
  }, [timings, tomorrowFajr, date]);

  return (
    <section className='prayertimes'>
      <div className="container prayer-times-container">

        <div className="top_sec">
          <div className="city">
            <h3>المدينة</h3>
            <select name="city" id="city" value={city} onChange={(e) => setCity(e.target.value)}>
              {CITIES.map((c) => (
                <option key={c.value} value={c.value}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="date">
            <div></div>
            <h3>التاريخ</h3>
            <h4 className='fw-bold'>الميلادي: {!date ? '00-00-0000' : date}</h4>
            <h4 className='fw-bold'>الهجري: {!higri ? '00-00-0000' : higri}</h4>
          </div>
        </div>

        <div className="countdown">
          <h5>الصلاة القادمة</h5>
          <h5>{nextPrayer}</h5>
          <h5>الوقت المتبقي</h5>
          <h5>{countdown}</h5>
        </div>

        <div className='times'>
          <Prayer name={'الفجر'} time={convertTo12(timings.Fajr)}/>
          <Prayer name={'الشروق'} time={convertTo12(timings.Sunrise)}/>
          <Prayer name={'الظهر'} time={convertTo12(timings.Dhuhr)}/>
          <Prayer name={'العصر'} time={convertTo12(timings.Asr)}/>
          <Prayer name={'المغرب'} time={convertTo12(timings.Maghrib)}/>
          <Prayer name={'العشاء'} time={convertTo12(timings.Isha)}/>
        </div>

        <audio ref={adhanAudio} preload="none" src="https://github.com/MedoHaytham/azan-for-prayer-app/raw/refs/heads/main/adhan.mp3" />

      </div>
    </section>
  );
};

export default PrayerTimes;
