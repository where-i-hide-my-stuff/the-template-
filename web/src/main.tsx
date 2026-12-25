import { FormEvent, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

type User = { email: string; role: string };

async function api(path: string, body?: object) {
  const res = await fetch('/api/auth/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error([data.message ?? 'Server is not reachable'].flat().join(', '));
  return data;
}

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('me').then(setUser).catch(() => {});
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setError('');
    try {
      if (action === 'register') await api('register', body);
      setUser(await api('login', body));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function logout() {
    await api('logout', {}).catch(() => {});
    setUser(null);
  }

  if (user)
    return (
      <main>
        <h1>Dashboard</h1>
        <p>{user.email} ({user.role})</p>
        <button onClick={logout}>Sign out</button>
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
