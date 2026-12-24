import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Alert,
  Anchor,
  Button,
  Container,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { authClient, refreshSession } from '../../lib/auth'
import { afterSignIn } from '../../lib/pendingTopic'
import {
  classifyAuthError,
  SESSION_NOT_KEPT_MESSAGE,
  signInErrorMessage,
} from '../../lib/authErrors'

export default function SignInPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [needsVerification, setNeedsVerification] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const showVerifiedMessage = searchParams.get('verified') === '1'
  const showPasswordResetMessage = searchParams.get('passwordReset') === '1'
  const verifyEmailHref = email
    ? `/verify-email?email=${encodeURIComponent(email)}`
    : '/verify-email'

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    setNeedsVerification(false)
    setSubmitting(true)
    try {
      const result = await authClient.signIn.email({ email, password })
      if (result.error) {
        setNeedsVerification(
          classifyAuthError(result.error) === 'email_unverified',
        )
        setError(signInErrorMessage(result.error))
        return
      }
      if (!(await refreshSession())) {
        setError(SESSION_NOT_KEPT_MESSAGE)
        return
      }
      navigate(afterSignIn())
    } catch (caughtError) {
      setError(signInErrorMessage(caughtError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Container size="xs" pt="sm" pb={80} px={24}>
      <form onSubmit={handleSubmit}>
        <Stack gap="md">
          <Title order={1}>Welcome back</Title>
          {showVerifiedMessage && (
            <Alert color="green">You're all set. Sign in to get started.</Alert>
          )}
          {showPasswordResetMessage && (
            <Alert color="green">
              Your password is changed. Sign in with the new one.
            </Alert>
          )}
          <TextInput
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
            required
          />
          <PasswordInput
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
            required
          />
          {error && (
            <Alert color="red" icon={<WarningCircleIcon weight="fill" />}>
              {error}
            </Alert>
          )}
          {needsVerification && (
            <Text className="soft">
              Have your code?{' '}
              <Anchor component={Link} to={verifyEmailHref}>
                Enter it here
              </Anchor>
            </Text>
          )}
          <Text className="soft">
            Forgot your password?{' '}
            <Anchor component={Link} to="/forgot-password">
              Reset it
            </Anchor>
          </Text>
          <Button type="submit" size="lg" loading={submitting}>
            Sign in
          </Button>
          <Text className="soft">
            New here?{' '}
            <Anchor component={Link} to="/sign-up">
              Create an account
            </Anchor>
          </Text>
        </Stack>
      </form>
    </Container>
  )
}
