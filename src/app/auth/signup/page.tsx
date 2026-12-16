import AuthForm from '@/components/auth/AuthForm'
import { authErrorMessage } from '@/lib/auth-params'

export default async function SignupPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await props.searchParams
  return <AuthForm mode="signup" initialError={authErrorMessage(params)} />
}
