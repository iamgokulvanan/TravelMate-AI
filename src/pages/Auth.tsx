import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { loginSchema, registerSchema, type LoginForm, type RegisterForm } from '../schemas/auth'
import { authApi } from '../services/api'
import { useUI } from '../store/ui'

const Err = ({ m }: { m?: string }) =>
  m ? (
    <p role="alert" className="text-sm text-red-600">
      {m}
    </p>
  ) : null

export function Login() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) })
  const [show, setShow] = useState(false)
  const nav = useNavigate()
  const setUser = useUI(s => s.setUser)

  const m = useMutation({
    mutationFn: authApi.login,
    onSuccess: u => {
      setUser(u)
      nav('/')
    },
  })

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-6 sm:py-10">
      <form
        onSubmit={handleSubmit(d => m.mutate(d))}
        className="card w-full max-w-sm space-y-3"
        noValidate
      >
        <h1 className="text-2xl font-bold">Welcome back</h1>

        <label className="block text-sm font-medium">
          Email
          <input
            className="input mt-1"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            {...register('email')}
          />
        </label>
        <Err m={errors.email?.message} />

        <label className="block text-sm font-medium">
          Password
          <span className="relative mt-1 block">
            <input
              className="input pr-10"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              {...register('password')}
            />
            <button
              type="button"
              aria-label="Toggle password"
              className="absolute right-2.5 top-2.5 text-muted hover:text-slate-800"
              onClick={() => setShow(!show)}
            >
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </span>
        </label>
        <Err m={errors.password?.message} />

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register('remember')} />
          Remember me
        </label>

        <Err m={m.error?.message} />

        <button className="btn w-full justify-center" disabled={m.isPending}>
          {m.isPending ? 'Signing in…' : 'Login'}
        </button>

        <p className="text-sm">
          New here?{' '}
          <Link className="text-primary hover:underline" to="/register">
            Create account
          </Link>{' '}
          ·{' '}
          <a className="text-primary hover:underline" href="mailto:support@travelmate.ai">
            Forgot password?
          </a>
        </p>
      </form>
    </main>
  )
}

export function Register() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) })
  const nav = useNavigate()
  const setUser = useUI(s => s.setUser)
  const m = useMutation({
    mutationFn: authApi.register,
    onSuccess: u => {
      setUser(u)
      nav('/')
    },
  })

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-6 sm:py-10">
      <form
        onSubmit={handleSubmit(({ name, email, password }) => m.mutate({ name, email, password }))}
        className="card w-full max-w-sm space-y-3"
        noValidate
      >
        <h1 className="text-2xl font-bold">Create account</h1>
        {(['name', 'email', 'password', 'confirm'] as const).map(f => (
          <div key={f}>
            <label className="block text-sm font-medium capitalize">
              {f === 'confirm' ? 'Confirm password' : f}
              <input
                className="input mt-1"
                type={f.includes('pass') || f === 'confirm' ? 'password' : f === 'email' ? 'email' : 'text'}
                inputMode={f === 'email' ? 'email' : undefined}
                autoComplete={
                  f === 'name'
                    ? 'name'
                    : f === 'email'
                      ? 'email'
                      : 'new-password'
                }
                {...register(f)}
              />
            </label>
            <Err m={errors[f]?.message} />
          </div>
        ))}
        <Err m={m.error?.message} />
        <button className="btn w-full justify-center" disabled={m.isPending}>
          {m.isPending ? 'Creating…' : 'Register'}
        </button>
        <p className="text-sm">
          Have an account?{' '}
          <Link className="text-primary hover:underline" to="/login">
            Login
          </Link>
        </p>
      </form>
    </main>
  )
}
