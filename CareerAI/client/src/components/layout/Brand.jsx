import { Link } from 'react-router-dom';
export default function Brand({ to = '/', light }) {
  return <Link to={to} className={`flex items-center gap-2.5 text-lg font-extrabold tracking-tight ${light ? 'text-white' : ''}`}><img src="/favicon.svg" alt="" className="size-9" />CareerAI</Link>;
}
