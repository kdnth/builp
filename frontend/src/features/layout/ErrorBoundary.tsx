import { Component, type ErrorInfo, type ReactNode } from 'react'
import CrashPage from './CrashPage'
import { crashDetail } from './crashDetail'

interface Props {
  children: ReactNode
  /** Changing this clears the crash: going to another page, for example. */
  resetKey?: string
}

interface State {
  detail: string | null
}

/** Shows the crash page instead of a blank one. React only offers this to
 * class components. */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { detail: null }

  static getDerivedStateFromError(error: unknown): State {
    return { detail: crashDetail(error) }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    this.setState({ detail: crashDetail(error, info.componentStack) })
  }

  componentDidUpdate(previous: Props, previousState: State) {
    // If the new page is the one that crashed, there was no crash before.
    if (
      previousState.detail !== null &&
      this.state.detail !== null &&
      previous.resetKey !== this.props.resetKey
    ) {
      this.setState({ detail: null })
    }
  }

  render() {
    return this.state.detail === null ? (
      this.props.children
    ) : (
      <CrashPage detail={this.state.detail} />
    )
  }
}
