import { useEffect, useState } from 'react'
import {
  ActionIcon,
  Drawer,
  Menu,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { Notifications } from '@mantine/notifications'
import { ListIcon, MoonIcon, SunIcon } from '@phosphor-icons/react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { canReadReports } from '../../lib/api'
import {
  authClient,
  refreshSession,
  useAuthSession,
  type AuthUser,
} from '../../lib/auth'
import { Logo } from '../books/Logo'
import GenerationJobIndicator from '../generation/GenerationJobIndicator'
import GenerationJobsWatcher from '../generation/GenerationJobsWatcher'
import { isActiveJob } from '../generation/generationProgress'
import { useGenerationJobs } from '../generation/generationJobsStore'
import ReportButton from '../help/ReportButton'
import ErrorBoundary from './ErrorBoundary'
import { placeOf } from './place'
import classes from './AppLayout.module.css'

const NAV = [
  { to: '/', label: 'My courses' },
  { to: '/explore', label: 'Explore' },
  { to: '/courses/generate', label: 'Make a course' },
]

/** Whether to show the Reports link. The API decides who can open the page. */
function useCanReadReports() {
  const userId = useAuthSession().data?.user.id
  const [allowedUserId, setAllowedUserId] = useState<string | null>(null)

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    canReadReports()
      .then((allowed) => {
        if (!cancelled && allowed) setAllowedUserId(userId)
      })
      .catch(() => {
        // api.ts logged it. The link stays hidden.
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  return userId !== undefined && allowedUserId === userId
}

async function signOut() {
  await authClient.signOut()
  await refreshSession()
}

function useLessonColors() {
  const { setColorScheme } = useMantineColorScheme()
  const dark = useComputedColorScheme('light') === 'dark'
  return { dark, toggle: () => setColorScheme(dark ? 'light' : 'dark') }
}

function AccountMenu({
  user,
  links,
  from,
}: {
  user: AuthUser
  links: { to: string; label: string }[]
  from: string
}) {
  return (
    <Menu position="bottom-end" width={220}>
      <Menu.Target>
        <button type="button" className={classes.link}>
          Account
        </button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>{user.name || user.email}</Menu.Label>
        {links.map(({ to, label }) => (
          <Menu.Item key={to} component={Link} to={to} state={{ from }}>
            {label}
          </Menu.Item>
        ))}
        <Menu.Item onClick={() => void signOut()}>Sign out</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  )
}

export default function AppLayout() {
  const [opened, { open, close }] = useDisclosure(false)
  const { pathname } = useLocation()
  const session = useAuthSession()
  const user = session.data?.user
  const making = useGenerationJobs().jobs.some(isActiveJob)
  const { dark, toggle } = useLessonColors()
  const inLesson = placeOf(pathname) === 'lesson'
  const more = [
    { to: '/help', label: 'Help' },
    ...(useCanReadReports() ? [{ to: '/reports', label: 'Reports' }] : []),
  ]
  const signIn = [
    { to: '/sign-in', label: 'Sign in' },
    { to: '/sign-up', label: 'Sign up' },
  ]

  // A visitor has no courses yet: their home is the welcome page.
  const nav = user || session.isPending ? NAV : NAV.slice(1)

  const isCurrent = (to: string) => (pathname === to ? 'page' : undefined)

  return (
    <>
      <a href="#main" className={classes.skip}>
        Skip to the page
      </a>
      <header className={classes.header}>
        <ActionIcon
          variant="transparent"
          c="inherit"
          size={44}
          className={classes.phone}
          aria-label="Menu"
          aria-expanded={opened}
          onClick={open}
        >
          <ListIcon size={28} weight="bold" />
        </ActionIcon>

        <Link
          to="/"
          className={classes.brand}
          data-tight={making || undefined}
          aria-label="builp, home"
        >
          <span className={classes.tile}>
            <Logo className={classes.logo} />
          </span>
          <span className={classes.name}>builp</span>
        </Link>

        <nav aria-label="Main" className={classes.nav}>
          {nav.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              className={classes.link}
              aria-current={isCurrent(to)}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className={classes.tools}>
          <GenerationJobIndicator />
          {inLesson && (
            <ActionIcon
              variant="transparent"
              c="inherit"
              size={44}
              className={classes.wide}
              onClick={toggle}
              aria-label="Switch between light and dark"
              title={dark ? 'Read on a light page' : 'Read on a dark page'}
            >
              {dark ? <SunIcon size={24} /> : <MoonIcon size={24} />}
            </ActionIcon>
          )}
          <ReportButton />
          <div className={classes.wide}>
            {user ? (
              <AccountMenu user={user} links={more} from={pathname} />
            ) : (
              !session.isPending && (
                <nav aria-label="Account" className={classes.account}>
                  {[more[0], ...signIn].map(({ to, label }) => (
                    <Link
                      key={to}
                      to={to}
                      state={{ from: pathname }}
                      className={classes.link}
                      aria-current={isCurrent(to)}
                    >
                      {label}
                    </Link>
                  ))}
                </nav>
              )
            )}
          </div>
        </div>
      </header>

      <Drawer
        opened={opened}
        onClose={close}
        title={user ? user.name || user.email : 'Menu'}
        size="min(320px, 86vw)"
        closeButtonProps={{ 'aria-label': 'Close the menu', size: 44 }}
      >
        <nav aria-label="Menu" className={classes.menu}>
          {[...nav, ...more, ...(user || session.isPending ? [] : signIn)].map(
            ({ to, label }) => (
              <Link
                key={to}
                to={to}
                state={{ from: pathname }}
                onClick={close}
                aria-current={isCurrent(to)}
              >
                {label}
              </Link>
            ),
          )}
          {inLesson && (
            <button type="button" onClick={toggle}>
              {dark ? 'Read on a light page' : 'Read on a dark page'}
            </button>
          )}
          {user && (
            <button
              type="button"
              onClick={() => {
                close()
                void signOut()
              }}
            >
              Sign out
            </button>
          )}
        </nav>
      </Drawer>

      <main id="main" tabIndex={-1} className={classes.main}>
        <ErrorBoundary resetKey={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
      <GenerationJobsWatcher />
      <Notifications position="bottom-right" />
    </>
  )
}
