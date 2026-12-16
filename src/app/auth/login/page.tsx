import AuthForm from '@/components/auth/AuthForm'
import { authErrorMessage } from '@/lib/auth-params'

export default async function LoginPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await props.searchParams
  return <AuthForm mode="login" initialError={authErrorMessage(params)} />
}
