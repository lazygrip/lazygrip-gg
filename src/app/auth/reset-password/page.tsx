import AuthForm from '@/components/auth/AuthForm'
import { authErrorMessage, recoveryTokenHash } from '@/lib/auth-params'

export default async function ResetPasswordPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await props.searchParams
  return (
    <AuthForm
      mode="confirm-reset"
      initialError={authErrorMessage(params)}
      initialTokenHash={recoveryTokenHash(params)}
    />
  )
}
