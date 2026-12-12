import axios from 'axios';
import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import compassImg from '../assets/compass-2.png';
import compassArrow from '../assets/qiblaArrow.png';

// أقصر فرق بين زاويتين (من -180 لـ 180) عشان البوصلة متلفش لفة كاملة عند 0/360
const shortestDelta = (from, to) => ((((to - from) % 360) + 540) % 360) - 180;

const needsPermission =
  typeof window !== 'undefined' &&
  typeof window.DeviceOrientationEvent !== 'undefined' &&
  typeof window.DeviceOrientationEvent.requestPermission === 'function';

const QiblaCompass = () => {

  const [direction, setDirection] = useState(0);
  const [deviceDeg, setDeviceDeg] = useState(0);
  const [sensorAllowed, setSensorAllowed] = useState(!needsPermission);

  // موقع المستخدم -> زاوية القبلة
  useEffect(() => {
    if (!navigator.geolocation) {
      toast.error('المتصفح لا يدعم تحديد الموقع', { toastId: 'geo-unsupported' });
      return;
    }

    let cancelled = false;

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;

        try {
          const response = await axios.get(`https://api.aladhan.com/v1/qibla/${lat}/${lon}`);
          if (!cancelled) setDirection(response.data.data.direction);
        } catch (error) {
          toast.error("Error fetching Qibla direction", { toastId: 'qibla-error' });
        }
      },
      () => toast.error("قم بتفعيل الـ GPS", { toastId: 'gps-error' })
    );

    return () => { cancelled = true; };
  }, []);

  // اتجاه الجهاز (البوصلة)
  useEffect(() => {
    if (!sensorAllowed) return;

    const handleOrientation = (event) => {
      let heading = null;

      if (typeof event.webkitCompassHeading === 'number') {
        // iOS: الاتجاه الحقيقي بالنسبة للشمال
        heading = event.webkitCompassHeading;
      } else if (event.alpha !== null && event.alpha !== undefined) {
        // Android: alpha بيزيد عكس عقارب الساعة فبنقلبه
        heading = 360 - event.alpha;
      }

      if (heading === null) return;

      setDeviceDeg((prev) => prev + shortestDelta(prev, heading) * 0.2);
    };

    // على أندرويد deviceorientationabsolute هو اللي بيدّي الشمال الحقيقي
    // (deviceorientation العادي ممكن يكون نسبي لوضع الجهاز وقت التشغيل)
    const eventName = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
    window.addEventListener(eventName, handleOrientation);

    return () => {
      window.removeEventListener(eventName, handleOrientation);
    };
  }, [sensorAllowed]);

  // iOS 13+ بيطلب إذن صريح من المستخدم (لازم يتطلب من ضغطة زر)
  const requestSensor = useCallback(async () => {
    try {
      const result = await window.DeviceOrientationEvent.requestPermission();
      if (result === 'granted') {
        setSensorAllowed(true);
      } else {
        toast.error('تم رفض إذن حساسات الحركة', { toastId: 'sensor-denied' });
      }
    } catch (error) {
      toast.error('تعذر تفعيل البوصلة', { toastId: 'sensor-error' });
    }
  }, []);

  return (
    <section className='qibla-compass'>
      <div className='container qibla-container'>
        <h2>اتجاه القبلة</h2>
        <div className='img-container'>
          <img className='compass-img' src={compassImg} alt="compass" style={{ transform: `rotate(${-deviceDeg}deg)` }} />
          <img className='arrow-img' src={compassArrow} alt="arrow" style={{ transform: `rotate(${direction - deviceDeg}deg) scale(0.4)`}}/>
        </div>
        <p>زاوية القبلة: {direction.toFixed(2)}°</p>
        {!sensorAllowed && (
          <button className='btn btn-light mt-3' onClick={requestSensor}>تفعيل البوصلة</button>
        )}
      </div>
    </section>
  );
};

export default QiblaCompass;
