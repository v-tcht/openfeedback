/** @jsxImportSource preact */
import type { JSX } from 'preact'

// Inline SVG icons (replacing lucide-react). Stroke icons inherit currentColor.
type IconProps = JSX.SVGAttributes<SVGSVGElement>

function stroke(props: IconProps, children: JSX.Element | JSX.Element[]) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      {...props}
    >
      {children}
    </svg>
  )
}

export const IconMessage = (p: IconProps) =>
  stroke(p, [
    <path key="b" d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />,
    <line key="l1" x1="9" y1="9" x2="15" y2="9" />,
    <line key="l2" x1="9" y1="13" x2="13" y2="13" />,
  ])

export const IconX = (p: IconProps) =>
  stroke(p, [<path key="a" d="M18 6 6 18" />, <path key="b" d="m6 6 12 12" />])

export const IconSend = (p: IconProps) =>
  stroke(p, [
    <path key="a" d="M22 2 11 13" />,
    <path key="b" d="M22 2 15 22l-4-9-9-4Z" />,
  ])

export const IconCamera = (p: IconProps) =>
  stroke(p, [
    <path
      key="a"
      d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3Z"
    />,
    <circle key="b" cx="12" cy="13" r="3" />,
  ])

export const IconPlus = (p: IconProps) =>
  stroke(p, [<path key="a" d="M5 12h14" />, <path key="b" d="M12 5v14" />])

export const IconPencil = (p: IconProps) =>
  stroke(p, [
    <path key="a" d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />,
    <path key="b" d="m15 5 4 4" />,
  ])

export const IconSquare = (p: IconProps) =>
  stroke(p, [<rect key="a" x="3" y="3" width="18" height="18" rx="2" />])

export const IconType = (p: IconProps) =>
  stroke(p, [
    <path key="a" d="M4 7V5h16v2" />,
    <path key="b" d="M9 19h6" />,
    <path key="c" d="M12 5v14" />,
  ])

export const IconUndo = (p: IconProps) =>
  stroke(p, [
    <path key="a" d="M3 7v6h6" />,
    <path key="b" d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />,
  ])

export const IconCheck = (p: IconProps) =>
  stroke(p, [<path key="a" d="M20 6 9 17l-5-5" />])

export const IconCheckCircle = (p: IconProps) =>
  stroke(p, [
    <path key="a" d="M22 11.1V12a10 10 0 1 1-5.9-9.1" />,
    <path key="b" d="m22 4-10 10.1-3-3" />,
  ])

export const IconChevronRight = (p: IconProps) =>
  stroke(p, [<path key="a" d="m9 18 6-6-6-6" />])

export const IconSpinner = (p: IconProps) =>
  stroke(p, [
    <path key="a" d="M21 12a9 9 0 1 1-6.2-8.6">
      <animateTransform
        attributeName="transform"
        type="rotate"
        from="0 12 12"
        to="360 12 12"
        dur="0.8s"
        repeatCount="indefinite"
      />
    </path>,
  ])
