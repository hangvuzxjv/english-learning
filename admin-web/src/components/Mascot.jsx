import mascotDefault from '../assets/mascot-default.svg';
import mascotHappy from '../assets/mascot-happy.svg';
import mascotSad from '../assets/mascot-sad.svg';

const mascots = {
  default: mascotDefault,
  happy: mascotHappy,
  sad: mascotSad,
};

export default function Mascot({ variant = 'default', className = '', alt = 'Voi English Learning' }) {
  return <img className={`elephant-mascot ${className}`} src={mascots[variant] || mascots.default} alt={alt} />;
}
