import { Link, Outlet, useLocation } from 'react-router-dom'
import {
  ActionIcon,
  Anchor,
  AppShell,
  Box,
  Burger,
  Group,
  Image,
  NavLink,
  Title,
  useMantineColorScheme,
  useComputedColorScheme,
  Text,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { Notifications } from '@mantine/notifications'
import {
  BookBookmarkIcon,
  CompassIcon,
  LifebuoyIcon,
  MoonIcon,
  SunIcon,
  TrayIcon,
  type Icon,
} from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { canReadReports } from '../../lib/api'
import { useAuthSession } from '../../lib/auth'
import ReportButton from '../help/ReportButton'
import ErrorBoundary from './ErrorBoundary'
import AuthStatus from './AuthStatus'
import GenerationJobIndicator from '../generation/GenerationJobIndicator'
import GenerationJobsWatcher from '../generation/GenerationJobsWatcher'
import { isActiveJob } from '../generation/generationProgress'
import { useGenerationJobs } from '../generation/generationJobsStore'
import logo from '../../assets/logo.png'

interface NavItem {
  to: string
  label: string
  Icon: Icon
}

const baseNavItems: NavItem[] = [
  { to: '/explore', label: 'Explore', Icon: CompassIcon },
  { to: '/', label: 'My Courses', Icon: BookBookmarkIcon },
  { to: '/help', label: 'Help', Icon: LifebuoyIcon },
]

const reportsNavItem: NavItem = {
  to: '/reports',
  label: 'Reports',
  Icon: TrayIcon,
}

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

function ColorSchemeToggle() {
  const { setColorScheme } = useMantineColorScheme()
  const computedColorScheme = useComputedColorScheme('light')

  function toggleColorScheme() {
    setColorScheme(computedColorScheme === 'dark' ? 'light' : 'dark')
  }

  return (
    <ActionIcon
      onClick={toggleColorScheme}
      variant="default"
      size="lg"
      aria-label="Switch between light and dark"
    >
      {computedColorScheme === 'dark' ? (
        <SunIcon size={18} />
      ) : (
        <MoonIcon size={18} />
      )}
    </ActionIcon>
  )
}

export default function AppLayout() {
  const [opened, { toggle, close }] = useDisclosure(false)
  const { pathname } = useLocation()
  const making = useGenerationJobs().jobs.some(isActiveJob)
  const navItems = useCanReadReports()
    ? [...baseNavItems, reportsNavItem]
    : baseNavItems

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{
        width: 300,
        breakpoint: 'sm',
        collapsed: { mobile: !opened, desktop: true },
      }}
      padding={0}
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap={'lg'} wrap="nowrap" flex="none">
            <Burger
              opened={opened}
              onClick={toggle}
              hiddenFrom="sm"
              size="sm"
              aria-label="Menu"
            />
            <Anchor
              component={Link}
              to="/"
              underline="never"
              c="inherit"
              onClick={close}
            >
              <Group gap="xs" wrap="nowrap">
                <Image src={logo} w={48} h={48} fit="contain" />
                <Title
                  order={2}
                  // A phone has no room for this next to the progress button.
                  visibleFrom={making ? 'sm' : undefined}
                >
                  builp
                </Title>
              </Group>
            </Anchor>
            <Group gap={'md'} visibleFrom="sm">
              {navItems.map(({ to, label, Icon }) => (
                <Anchor
                  key={to}
                  component={Link}
                  to={to}
                  state={{ from: pathname }}
                  underline="never"
                  c="dimmed"
                >
                  <Group gap={'xs'}>
                    <Icon size={16} />
                    <Text>{label}</Text>
                  </Group>
                </Anchor>
              ))}
            </Group>
          </Group>
          <Group gap="sm" wrap="nowrap" miw={0}>
            <GenerationJobIndicator />
            <Box visibleFrom="sm">
              <AuthStatus />
            </Box>
            <ReportButton />
            <Box visibleFrom="sm">
              <ColorSchemeToggle />
            </Box>
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="md">
        {navItems.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            component={Link}
            to={to}
            state={{ from: pathname }}
            label={label}
            leftSection={<Icon size={16} />}
            active={pathname === to}
            onClick={close}
          />
        ))}
        <Box mt="md" onClick={close}>
          <AuthStatus />
        </Box>
        <Box mt="md">
          <ColorSchemeToggle />
        </Box>
      </AppShell.Navbar>
      <AppShell.Main>
        <ErrorBoundary resetKey={pathname}>
          <Outlet />
        </ErrorBoundary>
      </AppShell.Main>
      <GenerationJobsWatcher />
      <Notifications position="bottom-right" />
    </AppShell>
  )
}
