// Stand-in for next/link on the review pages (no Next router there): an anchor that never leaves the
// page. It announces the path instead; the Portal and Admin views listen and show that screen (the Components view ignores it).
import type { AnchorHTMLAttributes } from "react"

export default function Link({ href, onClick, ...props }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string | { pathname?: string } }) {
  const path = typeof href === "string" ? href : (href.pathname ?? "#")
  return (
    <a
      href={path}
      onClick={(event) => {
        event.preventDefault()
        onClick?.(event)
        window.dispatchEvent(new CustomEvent("review:navigate", { detail: path }))
      }}
      {...props}
    />
  )
}
