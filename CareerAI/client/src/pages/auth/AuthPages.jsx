import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Button } from '@mui/material';
import { MailCheck } from 'lucide-react';
import AuthLayout from '../../components/layout/AuthLayout.jsx';
import Field, { emailRules, passwordRules } from '../../components/forms/Field.jsx';
import { Note } from '../../components/common/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAction } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';
import { opts, ROLE } from '../../utils/format.js';

const A = ({ to, children }) => <Link to={to} className="accent font-bold hover:underline">{children}</Link>;
const Submit = ({ busy, children }) => <Button type="submit" variant="contained" size="large" fullWidth loading={Boolean(busy)}>{children}</Button>;

export function Login({ admin }) {
  const { login } = useAuth();
  const { busy, run } = useAction();
  const { control, handleSubmit, getValues } = useForm({ defaultValues: { email: '', password: '' } });
  const [unverified, setUnverified] = useState(false);
  const submit = (v) => run(() => login(v, admin).catch((e) => { setUnverified(e.code === 'EMAIL_NOT_VERIFIED'); throw e; }));
  return (
    <AuthLayout title={admin ? 'Admin sign in' : 'Welcome back'} subtitle={admin ? 'For CareerAI administrators only.' : 'Sign in to continue your plan.'}>
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        <Field control={control} name="email" label="Email" type="email" autoComplete="email" required rules={emailRules} />
        <Field control={control} name="password" label="Password" type="password" autoComplete="current-password" required />
        <div className="text-right text-sm"><A to="/forgot-password">Forgot password?</A></div>
        {unverified && <Note>Check your inbox for the verification link. <button type="button" className="font-bold underline" onClick={() => run(() => api.post('/auth/resend-verification', { email: getValues('email') }), { success: 'If needed, a new link has been sent' })}>Send a new link</button></Note>}
        <Submit busy={busy}>Sign in</Submit>
      </form>
      <p className="muted mt-6 text-center text-sm">{admin ? <A to="/login">Go to user sign in</A> : <>New here? <A to="/register">Create an account</A></>}</p>
    </AuthLayout>
  );
}
export function Register() {
  const { register } = useAuth();
  const { busy, run } = useAction();
  const { control, handleSubmit, setError } = useForm({ defaultValues: { full_name: '', email: '', password: '', role: 'student' } });
  const [sent, setSent] = useState(false);
  const submit = async (v) => { const r = await run(() => register(v), { setError }); if (r?.verification_required) setSent(true); };
  if (sent) return <AuthLayout title="Check your inbox" subtitle="We sent you a link to confirm your email address. Open it, then sign in."><Button component={Link} to="/login" variant="contained" startIcon={<MailCheck size={18} />}>Go to sign in</Button></AuthLayout>;
  return (
    <AuthLayout title="Create your account" subtitle="It takes a minute. You can fill in your profile later.">
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        <Field control={control} name="full_name" label="Full name" autoComplete="name" required rules={{ minLength: { value: 2, message: 'Enter your full name' } }} />
        <Field control={control} name="email" label="Email" type="email" autoComplete="email" required rules={emailRules} />
        <Field control={control} name="role" label="I am a" type="select" required options={opts(...['student', 'job_seeker', 'professional'].map((r) => [r, ROLE[r]]))} />
        <Field control={control} name="password" label="Password" type="password" autoComplete="new-password" required rules={passwordRules} helper="At least 8 characters, with a letter and a number" />
        <Submit busy={busy}>Create account</Submit>
      </form>
      <p className="muted mt-6 text-center text-sm">Already registered? <A to="/login">Sign in</A></p>
    </AuthLayout>
  );
}
export function ForgotPassword() {
  const { busy, run } = useAction();
  const [done, setDone] = useState(false);
  const { control, handleSubmit } = useForm({ defaultValues: { email: '' } });
  return (
    <AuthLayout title="Reset your password" subtitle="Enter your email and we will send you a reset link.">
      {done ? <Note icon={MailCheck}>If that email is registered, a reset link is on its way. It works for one hour.</Note> : (
        <form onSubmit={handleSubmit(async (v) => setDone(Boolean(await run(() => api.post('/auth/forgot-password', v)))))} className="space-y-4" noValidate>
          <Field control={control} name="email" label="Email" type="email" required rules={emailRules} /><Submit busy={busy}>Send reset link</Submit></form>)}
      <p className="mt-6 text-center text-sm"><A to="/login">Back to sign in</A></p>
    </AuthLayout>
  );
}
export function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const { busy, run } = useAction();
  const { control, handleSubmit } = useForm({ defaultValues: { password: '', confirm: '' } });
  const submit = async ({ password }) => { if (await run(() => api.post('/auth/reset-password', { token: params.get('token') ?? '', password }), { success: 'Password updated. Please sign in.' })) { setUser(null); navigate('/login'); } };
  return (
    <AuthLayout title="Choose a new password" subtitle="You will be signed out on every device.">
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        <Field control={control} name="password" label="New password" type="password" autoComplete="new-password" required rules={passwordRules} />
        <Field control={control} name="confirm" label="Repeat new password" type="password" autoComplete="new-password" required rules={{ validate: (v, all) => v === all.password || 'Passwords do not match' }} />
        <Submit busy={busy}>Update password</Submit></form>
    </AuthLayout>
  );
}
export function VerifyEmail() {
  const [params] = useSearchParams();
  const { retry } = useAuth();
  const [state, setState] = useState({ title: 'Verifying your email', text: 'One moment.' });
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return; // the link works once; StrictMode runs effects twice in development
    once.current = true;
    api.post('/auth/verify-email', { token: params.get('token') ?? '' }).then(() => setState({ done: true, title: 'Email verified', text: 'Thank you. Your account is ready.' }), (e) => setState({ done: true, title: 'That link did not work', text: e.message }));
  }, [params]);
  return <AuthLayout title={state.title} subtitle={state.text}>{state.done && <Button variant="contained" component={Link} to="/login" onClick={retry}>Continue</Button>}</AuthLayout>;
}
