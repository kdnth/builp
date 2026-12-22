/** Another way to get help, shown to everyone. Set VITE_CONTACT_EMAIL where
 * the site is built. Without it, the Help page only offers its form. */
export const CONTACT_EMAIL = (
  import.meta.env.VITE_CONTACT_EMAIL as string | undefined
)?.trim()

export interface HelpLinkState {
  /** The page the person was on. */
  from?: string
  /** The course request they had trouble with. */
  jobId?: string
}
