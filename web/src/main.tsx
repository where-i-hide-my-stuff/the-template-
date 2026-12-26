import { FormEvent, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, User } from './api';
import { Items } from './Items';
import { EmailLink } from './EmailLink';
import { Password } from './Password';
import { Account } from './Account';
import { Users } from './Users';
import { Orders } from './Orders';
import { brand } from './brand';
import './styles.css';

document.title = brand.name;

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  // Links sent by email look like /#verify=... or /#reset=...
  const [link, setLink] = useState(() => location.hash.match(/^#(verify|reset)=([\w-]+)$/));

  useEffect(() => {
    api<User>('auth/me')
      .then(setUser)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setError('');
    setNotice('');
    try {
      if (action === 'register') {
        await api('auth/register', 'POST', body);
        setNotice('Check your email to finish creating your account.');
      } else setUser(await api<User>('auth/login', 'POST', body));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function logout() {
    await api('auth/logout', 'POST', {}).catch(() => {});
    setUser(null);
  }

  async function forgot(email: string) {
    setError('');
    setNotice('');
    if (!email) return setError('Type your email first');
    try {
      await api('auth/forgot', 'POST', { email });
      setNotice('If that account exists, we sent a link to it.');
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
        <h1>Page not found</h1>
        <a href="/">Go to the home page</a>
      </main>
    );

  if (loading) return <main>Loading...</main>;

  if (link) return <EmailLink type={link[1] as 'verify' | 'reset'} token={link[2]} onDone={closeLink} />;

  if (user)
    return (
      <main>
        <h1>{brand.name}</h1>
        <p>
          {user.email} ({user.role})
        </p>
        <button onClick={logout}>Sign out</button>
        <Items canEdit={user.role !== 'CUSTOMER'} />
        <Orders isStaff={user.role !== 'CUSTOMER'} />
        {user.role === 'ADMIN' && <Users myEmail={user.email} />}
        <h2>Account settings</h2>
        <Password />
        <Account isAdmin={user.role === 'ADMIN'} />
      </main>
    );

  return (
    <main>
      <h1>Sign in</h1>
      <form onSubmit={submit}>
        <input name="email" type="email" aria-label="Email" placeholder="Email" required />
        <input
          name="password"
          type="password"
          aria-label="Password (8+ characters)"
          placeholder="Password (8+ characters)"
          minLength={8}
          required
        />
        <input name="code" aria-label="2FA code" placeholder="2FA code (only if turned on)" />
        <button value="login">Sign in</button>
        <button value="register">Create account</button>
        <button type="button" onClick={(e) => forgot(String(new FormData(e.currentTarget.form!).get('email')))}>
          Forgot password
        </button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
