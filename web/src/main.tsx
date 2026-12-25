import { FormEvent, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, User } from './api';
import { Items } from './Items';
import { Password } from './Password';
import { Users } from './Users';
import './styles.css';

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<User>('auth/me').then(setUser).catch(() => {}).finally(() => setLoading(false));
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setError('');
    try {
      if (action === 'register') await api('auth/register', 'POST', body);
      setUser(await api<User>('auth/login', 'POST', body));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function logout() {
    await api('auth/logout', 'POST', {}).catch(() => {});
    setUser(null);
  }

  if (loading) return <main>Loading...</main>;

  if (user)
    return (
      <main>
        <h1>Dashboard</h1>
        <p>{user.email} ({user.role})</p>
        <button onClick={logout}>Sign out</button>
        <Items canEdit={user.role !== 'CUSTOMER'} />
        {user.role === 'ADMIN' && <Users myEmail={user.email} />}
        <Password />
      </main>
    );

  return (
    <main>
      <h1>Sign in</h1>
      <form onSubmit={submit}>
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password (8+ characters)" minLength={8} required />
        <button value="login">Sign in</button>
        <button value="register">Create account</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
