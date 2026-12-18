// Logged-out home page with the demo login (username only).
// Phone OTP through Supabase replaces the username form once auth is wired up.
import { useState, type FormEvent } from 'react';
import { Icon } from '../components/Icons';
import { roleDot } from '../components/roleDot';
import { useApp } from '../state/AppContext';

export function LoginView() {
  const { t, lang, data, roleName, actions } = useApp();
  const [username, setUsername] = useState('');
  const [err, setErr] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!username.trim()) return setErr(t('badUser'));
    if (!actions.login(username)) setErr(t('badUser'));
  }

  return (
    <div className="home">
      <section className="hero">
        <div className="wrap">
          <div className="home-top">
            <div className="logo">
              <div className="mark"><Icon.mark /></div>
              <b>Site<span>Kanakku</span></b>
            </div>
            <button className="ib" onClick={() => actions.setLang(lang === 'en' ? 'ta' : 'en')} aria-label={t('lang')}>
              <Icon.globe />{lang === 'en' ? 'EN' : 'த'}
            </button>
          </div>
          <h1>{t('heroTitle')}</h1>
          <p className="hero-sub">{t('heroSub')}</p>
          <ul className="feats">
            {(['feat1', 'feat2', 'feat3'] as const).map(k => <li key={k}>{t(k)}</li>)}
          </ul>
        </div>
      </section>

      <div className="wrap">
        <form className="card login" onSubmit={submit} noValidate>
          <h2>{t('loginTitle')}</h2>
          <p className="hint">{t('loginSub')}</p>
          <div className="f">
            <label htmlFor="l-u">{t('username')}</label>
            <input id="l-u" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false}
              placeholder="murugan" value={username} onChange={e => { setUsername(e.target.value); setErr(''); }} />
          </div>
          {err && <div className="err" role="alert">{err}</div>}
          <button className="btn pri" type="submit" style={{ width: '100%' }}>{t('login')}</button>
        </form>

        <div className="sec">{t('demoAccounts')}</div>
        <p className="hint" style={{ marginTop: -4 }}>{t('demoAccountsSub')}</p>
        <div className="menu">
          {data.members.map(m => (
            <button key={m.id} className="card" type="button" onClick={() => { setUsername(m.username); setErr(''); }}>
              <div className={`dot ${roleDot(m.role)}`}>{m.name.slice(0, 1)}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>@{m.username}</b>
                <span>{m.name !== roleName(m.role) && m.name + ' · '}{roleName(m.role)}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
