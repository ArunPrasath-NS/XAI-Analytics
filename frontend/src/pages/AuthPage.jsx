import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Check,
  ChevronRight,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { authAPI } from '../services/api';
import { useApp } from '../context/AppContext';

const fieldClassName =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100';

export default function AuthPage({ initialMode = 'login' }) {
  const [mode, setMode] = useState(initialMode);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const { login, notify } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const finishSignIn = (accessToken, user) => {
    login(accessToken, user);
    navigate(from, { replace: true });
  };

  const handleLoginSubmit = async (event) => {
    event.preventDefault();
    if (!loginUsername.trim() || !loginPassword) {
      setErrorMsg('Enter your username and password to continue.');
      return;
    }

    try {
      setLoading(true);
      setErrorMsg('');
      const { data } = await authAPI.login(loginUsername.trim(), loginPassword);
      finishSignIn(data.access_token, data.user);
      notify(`Welcome back, ${data.user.full_name || data.user.username}.`, 'success');
    } catch (error) {
      setErrorMsg(error.response?.data?.detail || 'We could not sign you in. Check your details and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (event) => {
    event.preventDefault();
    if (!regUsername.trim() || !regEmail.trim() || !regPassword) {
      setErrorMsg('Complete all required fields to create your account.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setErrorMsg('The passwords do not match.');
      return;
    }
    if (regPassword.length < 6) {
      setErrorMsg('Choose a password with at least 6 characters.');
      return;
    }

    try {
      setLoading(true);
      setErrorMsg('');
      const username = regUsername.trim();
      await authAPI.register({
        username,
        email: regEmail.trim(),
        password: regPassword,
        full_name: regFullName.trim() || username,
      });
      const { data } = await authAPI.login(username, regPassword);
      finishSignIn(data.access_token, data.user);
      notify('Your account is ready. Welcome to XAI Analytics.', 'success');
    } catch (error) {
      setErrorMsg(error.response?.data?.detail || 'Account creation failed. That username or email may already be registered.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      let response;
      try {
        response = await authAPI.login('demo_analyst', 'DemoPass123!');
      } catch {
        await authAPI.register({
          username: 'demo_analyst',
          email: 'analyst@enterprise.ai',
          password: 'DemoPass123!',
          full_name: 'Lead Data Scientist',
        });
        response = await authAPI.login('demo_analyst', 'DemoPass123!');
      }

      finishSignIn(response.data.access_token, response.data.user);
      notify('You are signed in to the demo workspace.', 'success');
    } catch {
      setErrorMsg('The demo workspace could not be opened. Please create an account or try again shortly.');
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrorMsg('');
  };

  return (
    <main className="relative min-h-screen overflow-x-hidden bg-[#080b14] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 18%, rgba(80, 83, 255, .24), transparent 34%), radial-gradient(circle at 84% 78%, rgba(31, 184, 200, .12), transparent 30%), linear-gradient(rgba(255,255,255,.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.025) 1px, transparent 1px)',
          backgroundSize: 'auto, auto, 48px 48px, 48px 48px',
        }}
      />
      <div aria-hidden="true" className="pointer-events-none absolute -left-40 top-1/3 h-96 w-96 rounded-full bg-indigo-600/10 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-36 -top-32 h-96 w-96 rounded-full bg-cyan-400/10 blur-3xl" />

      <div className="relative mx-auto flex min-h-screen max-w-[1440px] flex-col lg:flex-row">
        <aside className="hidden flex-1 flex-col justify-between px-12 py-10 lg:flex xl:px-20">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 shadow-lg shadow-indigo-950/30">
                <ShieldCheck className="h-6 w-6 text-cyan-200" />
              </div>
              <div>
                <p className="text-sm font-bold tracking-wide text-white">XAI ANALYTICS</p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">Intelligence workspace</p>
              </div>
            </div>

            <div className="mt-20 max-w-xl">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-300/20 bg-indigo-300/10 px-3 py-1.5 text-xs font-medium text-indigo-100">
                <Sparkles className="h-3.5 w-3.5 text-cyan-200" />
                From raw data to clear decisions
              </div>
              <h1 className="text-5xl font-semibold leading-[1.08] tracking-tight text-white xl:text-6xl">
                Make every
                <br />
                prediction
                <br />
                <span className="bg-gradient-to-r from-cyan-200 via-indigo-200 to-violet-300 bg-clip-text text-transparent">
                  make sense.
                </span>
              </h1>
              <p className="mt-6 max-w-lg text-base leading-7 text-slate-400">
                Explore data, compare machine-learning models, and see the evidence behind every result—all in one workspace.
              </p>
            </div>

            <div className="mt-12 max-w-xl rounded-2xl border border-white/10 bg-white/[0.045] p-5 shadow-2xl shadow-black/20 backdrop-blur-xl">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-400">MODEL PERFORMANCE</p>
                  <p className="mt-1 text-sm font-semibold text-white">Experiment overview</p>
                </div>
                <div className="flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                  <Activity className="h-3.5 w-3.5" />
                  Ready to explore
                </div>
              </div>

              <div className="mt-6 grid grid-cols-3 gap-3">
                {[
                  ['Models compared', '08'],
                  ['Best accuracy', '94.8%'],
                  ['Top driver', 'Tenure'],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-white/5 bg-black/20 px-3 py-3">
                    <p className="text-[10px] text-slate-500">{label}</p>
                    <p className="mt-1.5 text-sm font-semibold text-slate-100">{value}</p>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex h-24 items-end gap-2 rounded-xl border border-white/5 bg-[#0b1020]/80 px-4 pb-3 pt-4">
                {[34, 52, 43, 69, 58, 84, 74, 96, 79, 100, 86, 93].map((height, index) => (
                  <div
                    key={`${height}-${index}`}
                    className={`flex-1 rounded-t-sm ${index === 9 ? 'bg-cyan-300' : 'bg-indigo-400/60'}`}
                    style={{ height: `${height}%` }}
                  />
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <BarChart3 className="h-3.5 w-3.5 text-indigo-300" />
                  Evaluation metrics
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Database className="h-3.5 w-3.5 text-cyan-300" />
                  Explainable by design
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-white/10 pt-5 text-xs text-slate-500">
            <span>Secure access to your analytics workspace</span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              JWT protected
            </span>
          </div>
        </aside>

        <section className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8 lg:max-w-[560px] lg:px-12 xl:px-16">
          <div className="w-full max-w-[440px]">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10">
                <ShieldCheck className="h-5 w-5 text-cyan-200" />
              </div>
              <div>
                <p className="text-sm font-bold tracking-wide text-white">XAI ANALYTICS</p>
                <p className="text-[10px] uppercase tracking-[0.2em] text-slate-400">Intelligence workspace</p>
              </div>
            </div>

            <div className="rounded-[28px] border border-white/70 bg-[#f8fafc] p-6 text-slate-900 shadow-[0_32px_100px_-32px_rgba(74,76,255,0.42)] sm:p-9">
              <div className="mb-7">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">
                  {mode === 'login' ? 'Welcome back' : 'Get started'}
                </p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
                  {mode === 'login' ? 'Sign in to your space' : 'Create your account'}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {mode === 'login'
                    ? 'Your datasets and experiments are waiting.'
                    : 'Set up a workspace for your analytics projects.'}
                </p>
              </div>

              <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-200/70 p-1" role="tablist" aria-label="Account access">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => switchMode('login')}
                  className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                    mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => switchMode('register')}
                  className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                    mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Create account
                </button>
              </div>

              {errorMsg && (
                <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
                  <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-rose-500" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {mode === 'login' ? (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="login-username" className="mb-1.5 block text-xs font-semibold text-slate-700">Username</label>
                    <div className="relative">
                      <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="login-username"
                        type="text"
                        autoComplete="username"
                        value={loginUsername}
                        onChange={(event) => setLoginUsername(event.target.value)}
                        placeholder="Your username"
                        className={`${fieldClassName} pl-10`}
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="login-password" className="text-xs font-semibold text-slate-700">Password</label>
                      <span className="text-[11px] text-slate-400">At least 6 characters</span>
                    </div>
                    <div className="relative">
                      <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(event) => setLoginPassword(event.target.value)}
                        placeholder="Enter your password"
                        className={`${fieldClassName} pl-10 pr-11`}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="group mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:-translate-y-0.5 hover:shadow-indigo-500/30 disabled:translate-y-0 disabled:cursor-wait disabled:opacity-60"
                  >
                    {loading ? 'Signing you in…' : 'Continue to workspace'}
                    {!loading && <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />}
                  </button>

                  <div className="flex items-center gap-3 py-1">
                    <div className="h-px flex-1 bg-slate-200" />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-400">or</span>
                    <div className="h-px flex-1 bg-slate-200" />
                  </div>

                  <button
                    type="button"
                    onClick={handleDemoLogin}
                    disabled={loading}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50/50 disabled:cursor-wait disabled:opacity-60"
                  >
                    <KeyRound className="h-4 w-4 text-indigo-500" />
                    Explore the demo workspace
                    <ChevronRight className="ml-auto h-4 w-4 text-slate-400" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                  <div>
                    <label htmlFor="register-name" className="mb-1.5 block text-xs font-semibold text-slate-700">Full name <span className="text-slate-400">(optional)</span></label>
                    <input
                      id="register-name"
                      type="text"
                      autoComplete="name"
                      value={regFullName}
                      onChange={(event) => setRegFullName(event.target.value)}
                      placeholder="How should we address you?"
                      className={fieldClassName}
                    />
                  </div>
                  <div>
                    <label htmlFor="register-username" className="mb-1.5 block text-xs font-semibold text-slate-700">Username</label>
                    <input
                      id="register-username"
                      type="text"
                      autoComplete="username"
                      value={regUsername}
                      onChange={(event) => setRegUsername(event.target.value)}
                      placeholder="Choose a username"
                      className={fieldClassName}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="register-email" className="mb-1.5 block text-xs font-semibold text-slate-700">Email address</label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="register-email"
                        type="email"
                        autoComplete="email"
                        value={regEmail}
                        onChange={(event) => setRegEmail(event.target.value)}
                        placeholder="you@example.com"
                        className={`${fieldClassName} pl-10`}
                        required
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="register-password" className="mb-1.5 block text-xs font-semibold text-slate-700">Password</label>
                      <input
                        id="register-password"
                        type="password"
                        autoComplete="new-password"
                        value={regPassword}
                        onChange={(event) => setRegPassword(event.target.value)}
                        placeholder="6+ characters"
                        className={fieldClassName}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="register-confirm" className="mb-1.5 block text-xs font-semibold text-slate-700">Confirm password</label>
                      <input
                        id="register-confirm"
                        type="password"
                        autoComplete="new-password"
                        value={regConfirmPassword}
                        onChange={(event) => setRegConfirmPassword(event.target.value)}
                        placeholder="Repeat password"
                        className={fieldClassName}
                        required
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="group mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:-translate-y-0.5 disabled:translate-y-0 disabled:cursor-wait disabled:opacity-60"
                  >
                    {loading ? 'Creating your account…' : 'Create account and continue'}
                    {!loading && <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />}
                  </button>
                </form>
              )}

              <p className="mt-6 flex items-center justify-center gap-2 text-center text-[11px] text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                Your account and workspace are protected by secure sign-in.
              </p>
            </div>

            <p className="mt-5 text-center text-xs text-slate-500">
              Explainable AI • Automated machine learning • Decision support
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
