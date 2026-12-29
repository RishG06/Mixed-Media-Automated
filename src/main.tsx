import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import Rebuild from './Rebuild';
import Editor from './editor/Editor';
import Icon from './icons';
import { Strip } from './scenes';
import './theme.css';
import './styles.css';
import './editor/editor.css';
import './shell.css';

document.title = 'mix.ish';

const TABS = [['Edit video', 'edit'], ['Make sheets', 'sheets'], ['Rebuild video', 'film']] as const;

function Root() {
  const [tab, setTab] = useState(0);
  const [edit, setEdit] = useState<{ file: File; shape: string }>();
  return (
    <div className={tab === 0 ? 'app editing' : 'app'}>
      <div className="sheets-ui">
        <header>
          <h1>mix<span>.</span>ish</h1>
          <Strip />
          <nav>
            {TABS.map(([name, icon], i) => (
              <button key={name} className="tab" aria-current={tab === i ? 'page' : undefined} onClick={() => setTab(i)}>
                <Icon name={icon} />{name}
              </button>
            ))}
          </nav>
        </header>
      </div>
      <div className="edit-ui" hidden={tab !== 0}>
        <Editor active={tab === 0} onImages={(file, shape) => { setEdit({ file, shape }); setTab(1); }} />
      </div>
      <div className="sheets-ui" hidden={tab !== 1}><App edit={edit} /></div>
      <div className="sheets-ui" hidden={tab !== 2}><Rebuild edit={edit?.file} /></div>
      <footer style={{ textAlign: 'right', padding: '4px 12px', fontSize: 12, color: 'var(--ink-soft)' }}>made with 🤍 Colour.ishh</footer>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Root />);
