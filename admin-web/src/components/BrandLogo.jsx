import { useState } from 'react';
import logo from '../assets/icon.png';

export default function BrandLogo() {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return <span className="brand-mark-fallback" aria-label="English Learning">EL</span>;
  }

  return <img className="brand-logo-image" src={logo} alt="English Learning" onError={() => setFailed(true)} />;
}
