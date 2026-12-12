import axios from 'axios';
import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import CircleProgress from './../components/circleProgress';

const ZkerPage = () => {
  const { category } = useParams();
  const [azkar, setAzkar] = useState([]);
  const [index, setIndex] = useState(0);
  const [counter, setCounter] = useState(0);
  const [disabled, setDisabled] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    // نرجّع كل الحالة للصفر لما الفئة تتغير
    setAzkar([]);
    setIndex(0);
    setCounter(0);
    setDisabled(false);

    async function fetchAzkar() {
      try {
        // الملف موجود محليًا في public/jsons، فمفيش داعي نعتمد على GitHub
        let response = await axios.get(`${process.env.PUBLIC_URL}/jsons/azkar.json`, { signal: controller.signal });
        const list = response.data[category];
        if (!Array.isArray(list)) {
          toast.error('القسم المطلوب غير موجود', { toastId: 'zker-missing' });
          return;
        }
        setAzkar(list);
      } catch (error) {
        if (axios.isCancel(error)) return;
        toast.error('Error on fetchAzkar: ' + error.message, { toastId: 'zker-error' });
      }
    }

    fetchAzkar();

    return () => controller.abort();
  }, [category]);

  const current = azkar[index];
  const target = Math.max(1, parseInt(current?.count, 10) || 1);
  const percentage = current ? Math.min(100, (counter / target) * 100) : 0;

  function counterHandler() {
    if (disabled || !current) return;

    const newCounter = counter + 1;

    if (newCounter >= target) {
      if (index !== azkar.length - 1) {
        setIndex((prev) => prev + 1);
        setCounter(0);
      } else {
        setCounter(newCounter);
        setDisabled(true);
      }
    } else {
      setCounter(newCounter);
    }
  }

  function restart() {
    setIndex(0);
    setCounter(0);
    setDisabled(false);
  }

  return (
    <section className='zker-page'>
      <div className='container zker-container'>
        <div className='top-sec'>
          <span className="category">{category}</span>
          <span>{index + 1} / {azkar.length}</span>
        </div>
        {current ? <h2 className='zker-text'>{current.content}</h2> : ""}
        <div className="progress-circle">
          <button className="counter" disabled={disabled} onClick={counterHandler}>{counter}</button>
          <CircleProgress percentage={percentage} circleWidth={55.6} />
        </div>
        {current ? <span className=''>عدد مرات الذكر: {current.count}</span> : ''}
        {disabled && (
          <div className='text-center'>
            <p className='mb-2'>تقبل الله طاعتكم 🤍</p>
            <button className='btn btn-light me-2' onClick={restart}>إعادة</button>
            <Link className='btn btn-outline-light' to='/azkar'>الأذكار</Link>
          </div>
        )}
      </div>
    </section>
  );
}

export default ZkerPage;
