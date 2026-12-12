import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import logo from '../assets/muslim360logo.png'

const Navbar = () => {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <nav className="navbar navbar-dark navbar-expand-lg">
      <div className="container-fluid ">
        <NavLink className="navbar-brand fs-4" to="/" onClick={close}><img width='105px' src={logo} alt="Muslim 360"/></NavLink>
        <button
          className="navbar-toggler"
          type="button"
          aria-controls="navbarSupportedContent"
          aria-expanded={open}
          aria-label="Toggle navigation"
          onClick={() => setOpen((prev) => !prev)}
        >
          <span className="navbar-toggler-icon"></span>
        </button>
        <div className={`collapse navbar-collapse${open ? ' show' : ''}`} id="navbarSupportedContent">
          <ul className="navbar-nav me-3 mb-2 mb-lg-0 fs-5">
            <li className="nav-item">
              <NavLink className="nav-link" to="/" onClick={close}>اوقات الصلاة</NavLink>
            </li>
            <li className="nav-item">
              <NavLink className="nav-link" to="/quran" onClick={close}>القرآن</NavLink>
            </li>
            <li className="nav-item">
              <NavLink className="nav-link" to="/azkar" onClick={close}>اذكار</NavLink>
            </li>
            <li className="nav-item">
              <NavLink className="nav-link" to="/qibla-compass" onClick={close}>إتجاه القبلة</NavLink>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
