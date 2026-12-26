import { FormEvent, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, signedOut, User } from './api';
import { useBusy } from './useBusy';
import { Items } from './Items';
import { EmailLink } from './EmailLink';
import { Password } from './Password';
import { Account } from './Account';
import { Users } from './Users';
import { Orders } from './Orders';
import { brand } from './brand';
import { Contact } from './Contact';
import { Messages } from './Messages';
import { language, switchLanguage, t } from './i18n';
import './styles.css';

document.title = brand.name;
document.documentElement.lang = language;
document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';

const languageButton = (
  <button type="button" className="language" lang={language === 'ar' ? 'en' : 'ar'} onClick={switchLanguage}>
    {language === 'ar' ? 'English' : 'العربية'}
  </button>
);

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  // Links sent by email look like /#verify=... or /#reset=...
  const [link, setLink] = useState(() => location.hash.match(/^#(verify|reset|email)=([\w-]+)$/));

  const [busy, once] = useBusy();

  useEffect(() => {
    const show = () => {
      setUser(null);
      setNotice(t('Your session ended. Sign in again.'));
    };
    window.addEventListener(signedOut, show);
    return () => window.removeEventListener(signedOut, show);
  }, []);

  useEffect(() => {
    api<User>('auth/me')
      .then(setUser)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
    const body = Object.fromEntries(new FormData(e.currentTarget));
    once(async () => {
      setError('');
      setNotice('');
      try {
        if (action === 'register') {
          await api('auth/register', 'POST', body);
          setNotice(t('Check your email to finish creating your account.'));
        } else setUser(await api<User>('auth/login', 'POST', body));
      } catch (err) {
        setError((err as Error).message);
      }
    });
  }

  async function logout() {
    await api('auth/logout', 'POST', {}).catch(() => {});
    setUser(null);
  }

  async function forgot(email: string) {
    setError('');
    setNotice('');
    if (!email) return setError(t('Type your email first'));
    try {
      await api('auth/forgot', 'POST', { email });
      setNotice(t('If that account exists, we sent a link to it.'));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function closeLink(message: string) {
    history.replaceState(null, '', '/');
    setLink(null);
    setUser(null);
    setNotice(message);
  }

  if (location.pathname !== '/')
    return (
      <main>
        <h1>{t('Page not found')}</h1>
        <a href="/">{t('Go to the home page')}</a>
      </main>
    );

  if (loading) return <main>{t('Loading...')}</main>;

  if (link) return <EmailLink type={link[1] as 'verify' | 'reset' | 'email'} token={link[2]} onDone={closeLink} />;

  if (user)
    return (
      <main>
        {languageButton}
        <h1>{brand.name}</h1>
        <p>
          {user.email} ({t(user.role)})
        </p>
        <button onClick={logout}>{t('Sign out')}</button>
        <Items canEdit={user.role !== 'CUSTOMER'} />
        <Orders isStaff={user.role !== 'CUSTOMER'} />
        {user.role !== 'CUSTOMER' && <Messages />}
        {user.role === 'ADMIN' && <Users myEmail={user.email} />}
        <h2>{t('Account settings')}</h2>
        <Password />
        <Account isAdmin={user.role === 'ADMIN'} />
      </main>
    );

  return (
    <main>
      {languageButton}
      <h1>{t('Sign in')}</h1>
      <form onSubmit={submit}>
        <input name="email" type="email" aria-label={t('Email')} placeholder={t('Email')} required />
        <input
          name="password"
          type="password"
          aria-label={t('Password (8+ characters)')}
          placeholder={t('Password (8+ characters)')}
          minLength={8}
          required
        />
        <input name="code" aria-label={t('2FA code')} placeholder={t('2FA code (only if turned on)')} />
        <button value="login" disabled={busy}>
          {t('Sign in')}
        </button>
        <button value="register" disabled={busy}>
          {t('Create account')}
        </button>
        <button type="button" onClick={(e) => forgot(String(new FormData(e.currentTarget.form!).get('email')))}>
          {t('Forgot password')}
        </button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      <Contact />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
