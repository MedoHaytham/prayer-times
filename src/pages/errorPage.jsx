import React from 'react';
import { Link } from 'react-router-dom';

const ErrorPage = () => {
  return ( 
    <div className='d-flex flex-column align-items-center text-light'>
      <h1 className='mt-5 error-page'>الصفحة غير موجودة</h1>
      <Link className='btn btn-outline-light mt-3' to='/'>العودة للرئيسية</Link>
    </div>
  );
}
 
export default ErrorPage;
