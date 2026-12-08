import { useId, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { cx } from './messages'
import { consentMessages, type ConsentMessages } from './consent-messages'

export type ConsentNotice = {
  /** Where the notice lives (the store resolves it: a page path or setting, never a literal of the SDK). */
  href: string
  /** Link text; default «Aviso de privacidad» / «Privacy notice». */
  label?: ReactNode
  /** Text before the link (e.g. «Lee nuestro»). Optional. */
  hint?: ReactNode
}

export type ConsentCheckboxClassNames = Partial<Record<'root' | 'row' | 'input' | 'label' | 'helper' | 'notice' | 'link' | 'error', string>>

export type ConsentCheckboxProps = {
  /** What the buyer accepts, in the store's words (required: the SDK writes no consent text). */
  label: ReactNode
  /** Field name for a native form post (default `consent`). */
  name?: string
  /** Support text under the label (what it is used for, how to revoke it). Read by assistive tech. */
  helper?: ReactNode
  /** Error text. Sets `aria-invalid` and is announced (`role="alert"`). `true` shows the generic «required» message. */
  error?: ReactNode | boolean
  /** Link to the privacy notice, opened in another tab with a hidden «(opens in a new tab)» warning. */
  notice?: ConsentNotice
  /** Extra ids that describe the field (added to the helper/notice/error ones). */
  describedBy?: string
  locale?: string
  messages?: Partial<ConsentMessages>
  className?: string
  classNames?: ConsentCheckboxClassNames
} & Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'className' | 'children' | 'aria-describedby'>

const hidden = { position: 'absolute', width: 1, height: 1, margin: -1, padding: 0, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0 } as const

/**
 * Accessible consent checkbox: a native `<input type="checkbox">` (works without JS, posts `name=true`), never
 * pre-checked, with its label, optional help, error state and a link to the privacy notice. All the words come from the
 * store; only the generic texts (link name, «opens in a new tab», «required») are i18n (es/en) and overridable.
 * Uncontrolled by default; pass `checked` + `onChange` to control it.
 */
export function ConsentCheckbox({ label, name = 'consent', helper, error, notice, describedBy, locale, messages, className, classNames = {}, id, value = 'true', ...rest }: ConsentCheckboxProps) {
  const uid = useId()
  const inputId = id ?? `${uid}-consent`
  const m = consentMessages(locale, messages)
  const errorText = error === true ? m['consent.required'] : error || null
  const helperId = helper ? `${inputId}-help` : undefined
  const noticeId = notice ? `${inputId}-notice` : undefined
  const errorId = errorText ? `${inputId}-error` : undefined
  const described = [describedBy, helperId, noticeId, errorId].filter(Boolean).join(' ') || undefined
  return (
    <div data-sf-consent="" data-invalid={errorText ? '' : undefined} className={cx(className, classNames.root)}>
      <div data-sf-consent-row="" className={classNames.row} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
        <input {...rest} id={inputId} name={name} value={value} type="checkbox" aria-describedby={described} aria-invalid={errorText ? true : undefined} className={classNames.input} />
        <label htmlFor={inputId} className={classNames.label}>
          {label}
        </label>
      </div>
      {helper ? (
        <p id={helperId} data-sf-consent-help="" className={classNames.helper}>
          {helper}
        </p>
      ) : null}
      {notice ? (
        <p id={noticeId} data-sf-consent-notice="" className={classNames.notice}>
          {notice.hint ? <>{notice.hint} </> : null}
          <a href={notice.href} target="_blank" rel="noopener noreferrer" className={classNames.link}>
            {notice.label ?? m['consent.noticeLink']}
            <span style={hidden}> {m['consent.newTab']}</span>
          </a>
        </p>
      ) : null}
      {errorText ? (
        <p id={errorId} role="alert" data-sf-consent-error="" className={classNames.error}>
          {errorText}
        </p>
      ) : null}
    </div>
  )
}
