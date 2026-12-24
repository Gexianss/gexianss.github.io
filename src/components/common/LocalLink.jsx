import { Link } from 'react-router-dom';
import { useLang } from '../../hooks/useLang.js';

// 站內連結：to 寫不含語言的路徑（/resume），英文版會自動變成 /en/resume
export default function LocalLink({ to, ...rest }) {
  const lang = useLang();
  return <Link to={lang.to(to)} {...rest} />;
}
