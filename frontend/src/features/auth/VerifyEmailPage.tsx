import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Alert,
  Anchor,
  Button,
  Container,
  Paper,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { authClient, refreshSession } from '../../lib/auth'
import {
  sendCodeErrorMessage,
  verificationErrorMessage,
} from '../../lib/authErrors'

export default function VerifyEmailPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const token = searchParams.get('token')
  const fromSignUp = searchParams.get('fromSignUp') === '1'
  const queryError = searchParams.get('error')?.toLowerCase()

  const [email, setEmail] = useState(() => searchParams.get('email') ?? '')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(() => {
    if (queryError === 'invalid_token') {
      return 'That link has expired. Send yourself a new code below.'
    }
    return null
  })
  const [notice, setNotice] = useState<string | null>(() => {
    if (fromSignUp) {
      return "You're almost in. Check your email for a code."
    }
    return null
  })
  const [verifyingCode, setVerifyingCode] = useState(false)
  const [resending, setResending] = useState(false)
  const [verifyingLink, setVerifyingLink] = useState(false)

  useEffect(() => {
    const verificationToken = token
    if (!verificationToken) {
      return
    }

    let active = true

    async function verifyFromToken(verificationTokenValue: string) {
      setVerifyingLink(true)
      setError(null)
      setNotice('Checking your link...')
      try {
        const result = await authClient.verifyEmail({
          query: { token: verificationTokenValue },
        })
        if (!active) {
          return
        }
        if (result.error) {
          setNotice(null)
          setError(verificationErrorMessage(result.error))
          return
        }

        await refreshSession()
        const session = await authClient.getSession()
        if (!active) {
          return
        }
        if (session.data?.session) {
          navigate('/', { replace: true })
          return
        }
        navigate('/sign-in?verified=1', { replace: true })
      } catch (caughtError) {
        if (!active) {
          return
        }
        setNotice(null)
        setError(verificationErrorMessage(caughtError))
      } finally {
        if (active) {
          setVerifyingLink(false)
        }
      }
    }

    void verifyFromToken(verificationToken)
    return () => {
      active = false
    }
  }, [navigate, token])

  async function handleVerifyCode(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    setNotice(null)

    const normalizedEmail = email.trim()
    const normalizedCode = code.trim()
    if (!normalizedEmail || !normalizedCode) {
      setError('Enter your email and the code we sent you.')
      return
    }

    setVerifyingCode(true)
    try {
      const result = await authClient.emailOtp.verifyEmail({
        email: normalizedEmail,
        otp: normalizedCode,
      })
      if (result.error) {
        setError(verificationErrorMessage(result.error))
        return
      }

      await refreshSession()
      const session = await authClient.getSession()
      if (session.data?.session) {
        navigate('/', { replace: true })
        return
      }
      navigate('/sign-in?verified=1', { replace: true })
    } catch (caughtError) {
      setError(verificationErrorMessage(caughtError))
    } finally {
      setVerifyingCode(false)
    }
  }

  async function handleResend() {
    setError(null)
    setNotice(null)
    const normalizedEmail = email.trim()
    if (!normalizedEmail) {
      setError('Enter your email so we know where to send the code.')
      return
    }

    setResending(true)
    try {
      // Always a code, never a link. Neon's shared email provider can't send
      // links, and asking for one can look like it worked.
      const result = await authClient.emailOtp.sendVerificationOtp({
        email: normalizedEmail,
        type: 'email-verification',
      })
      if (result.error) {
        setError(sendCodeErrorMessage(result.error))
        return
      }

      setNotice(
        'We sent you a new code. It can take a minute to show up, so check spam too.',
      )
    } catch (caughtError) {
      setError(sendCodeErrorMessage(caughtError))
    } finally {
      setResending(false)
    }
  }

  return (
    <Container size="xs" py="xl">
      <Paper withBorder radius="md" p="lg">
        <form onSubmit={handleVerifyCode}>
          <Stack gap="md">
            <Title order={2}>Check your email</Title>
            <Text size="sm" c="dimmed">
              We emailed you a code. Enter it here to finish setting up your
              account. If it's not in your inbox, check spam.
            </Text>
            {verifyingLink && (
              <Alert color="blue" radius="md">
                Hang on while we check your link...
              </Alert>
            )}
            {notice && (
              <Alert color="green" radius="md">
                {notice}
              </Alert>
            )}
            {error && (
              <Alert
                color="red"
                icon={<WarningCircleIcon weight="fill" />}
                radius="md"
              >
                {error}
              </Alert>
            )}
            <TextInput
              label="Email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
              required
            />
            <TextInput
              label="Code"
              value={code}
              onChange={(event) => setCode(event.currentTarget.value)}
              required
            />
            <Button
              type="submit"
              loading={verifyingCode}
              disabled={verifyingLink}
            >
              Confirm my email
            </Button>
            <Button
              type="button"
              variant="default"
              loading={resending}
              onClick={handleResend}
              disabled={verifyingLink}
            >
              Send a new code
            </Button>
            <Text size="sm" c="dimmed">
              No code after a few minutes?{' '}
              <Anchor
                component={Link}
                to="/help"
                state={{ from: '/verify-email' }}
              >
                Get help
              </Anchor>
            </Text>
            <Text size="sm" c="dimmed">
              Already confirmed?{' '}
              <Anchor component={Link} to="/sign-in">
                Sign in
              </Anchor>
            </Text>
          </Stack>
        </form>
      </Paper>
    </Container>
  )
}
