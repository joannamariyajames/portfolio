import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { useAuth } from './auth'

const schema = z.object({
  email: z.email('Enter your email address.'),
  password: z.string().min(1, 'Enter your password.'),
})

export function Login() {
  const { signIn } = useAuth()
  const [problem, setProblem] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })

  return (
    <main className="gate">
      <div className="gate__card">
        <h1>Sign in</h1>
        <p>This area manages the portfolio.</p>
        <form noValidate onSubmit={handleSubmit(async ({ email, password }) => {
          setProblem('')
          setProblem((await signIn(email, password).catch(() => 'Could not reach Supabase.')) ?? '')
        })}>
          <div className="field">
            <label className="field__label" htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="username" aria-invalid={Boolean(errors.email)} {...register('email')} />
            {errors.email && <p className="field__error">{errors.email.message}</p>}
          </div>
          <div className="field">
            <label className="field__label" htmlFor="password">Password</label>
            <input id="password" type="password" autoComplete="current-password" aria-invalid={Boolean(errors.password)} {...register('password')} />
            {errors.password && <p className="field__error">{errors.password.message}</p>}
          </div>
          {problem && <p className="notice notice--error" role="alert">{problem}</p>}
          <button type="submit" className="button" disabled={isSubmitting}>{isSubmitting ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <Link to="/" className="link">Back to the site</Link>
      </div>
    </main>
  )
}
