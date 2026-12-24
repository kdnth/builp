import { Center, Loader } from '@mantine/core'
import { useAuthSession } from '../../lib/auth'
import MyCoursesPage from '../books/MyCoursesPage'
import LandingPage from './LandingPage'

export default function HomeRoute() {
  const session = useAuthSession()

  if (session.isPending) {
    return (
      <Center py={80}>
        <Loader />
      </Center>
    )
  }

  return session.data ? <MyCoursesPage /> : <LandingPage />
}
