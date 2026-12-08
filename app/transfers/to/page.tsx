import { permanentRedirect } from 'next/navigation'

/** /transfers/to on its own names no town: the towns and every hotel are on /transfers. */
export default function TransfersToPage() {
  permanentRedirect('/transfers')
}
