import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import Rebuild from './Rebuild';
import Icon from './icons';
import { Strip } from './scenes';
import './theme.css';
import './styles.css';

function Root() {
  const [tab, setTab] = useState(0);
  return (
    <>
      <header>
        <h1>colour<span>.</span>ishh</h1>
        <Strip />
        <nav>
          {['Make sheets', 'Rebuild video'].map((name, i) => (
            <button key={name} className="tab" aria-current={tab === i ? 'page' : undefined} onClick={() => setTab(i)}>
              <Icon name={i ? 'film' : 'sheets'} />{name}
            </button>
          ))}
        </nav>
      </header>
      <div hidden={tab !== 0}><App /></div>
      <div hidden={tab !== 1}><Rebuild /></div>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Root />);
