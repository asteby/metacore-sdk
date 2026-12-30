// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { FormModal } from './form-modal'
import { Modal } from './modal'
import { ResponsiveDialog, type ResponsiveDialogFooter } from './responsive-dialog'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | null = null
let host: HTMLDivElement | null = null
const realMatchMedia = window.matchMedia

function setViewport(desktop: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: desktop,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}

afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  root = null
  host = null
  document.body.innerHTML = ''
  window.matchMedia = realMatchMedia
})

function mount(node: React.ReactNode) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root!.render(node))
}

const q = <T extends Element = HTMLElement>(sel: string) => document.querySelector(sel) as T | null
const footerActions = () =>
  Array.from(document.querySelectorAll<HTMLButtonElement>('[data-slot=dialog-footer] button[data-action]')).map(
    (b) => b.dataset.action,
  )

const footer = (run = vi.fn()): ResponsiveDialogFooter => ({
  primary: { key: 'confirm', label: 'Confirmar picking', run },
  secondary: [
    { key: 'print', label: 'Imprimir surtido', run: vi.fn() },
    { key: 'label', label: 'Imprimir etiqueta', run: vi.fn() },
  ],
  destructive: [{ key: 'release', label: 'Liberar apartado', run: vi.fn() }],
  extra: [{ key: 'history', label: 'Ver historial', run: vi.fn() }],
})

describe('ResponsiveDialog — desktop (≥ 768px)', () => {
  it('is a centered dialog with footer order [destructive] … [extra] [secondary] [PRIMARY]', () => {
    setViewport(true)
    mount(
      <ResponsiveDialog open onOpenChange={() => {}} title='Despacho SO-00004' footer={footer()}>
        cuerpo
      </ResponsiveDialog>,
    )
    const dialog = q('[role=dialog]')!
    expect(dialog.dataset.variant).toBe('dialog')
    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy()
    expect(q(`#${CSS.escape(dialog.getAttribute('aria-labelledby')!)}`)?.textContent).toBe('Despacho SO-00004')
    expect(footerActions()).toEqual(['release', 'history', 'print', 'label', 'confirm'])
    const primaries = document.querySelectorAll('[data-slot=dialog-footer] [data-variant=default]')
    expect(primaries).toHaveLength(1)
    expect(q('[data-action=release]')!.className).toContain('text-destructive')
    expect(q('[data-slot=responsive-dialog-handle]')).toBeNull()
    // Close button: labelled, 44px.
    const close = q('[data-slot=dialog-close]')!
    expect(close.getAttribute('aria-label')).toBe('Cerrar')
    expect(close.className).toContain('size-11')
  })

  it('confirms destructive actions before running them', async () => {
    setViewport(true)
    const release = vi.fn()
    mount(
      <ResponsiveDialog
        open
        onOpenChange={() => {}}
        title='T'
        footer={{ destructive: [{ key: 'release', label: 'Liberar apartado', run: release, confirm: { title: '¿Liberar el apartado?' } }] }}
      />,
    )
    act(() => q<HTMLButtonElement>('[data-action=release]')!.click())
    expect(release).not.toHaveBeenCalled()
    const alert = q('[role=alertdialog]')!
    expect(alert.textContent).toContain('¿Liberar el apartado?')
    const ok = Array.from(alert.querySelectorAll('button')).find((b) => b.textContent === 'Liberar apartado')!
    await act(async () => ok.click())
    expect(release).toHaveBeenCalledTimes(1)
  })

  it('shows a spinner on the pending primary and locks the other actions', async () => {
    setViewport(true)
    let resolve!: () => void
    const run = vi.fn(() => new Promise<void>((r) => (resolve = r)))
    mount(
      <ResponsiveDialog open onOpenChange={() => {}} title='T' footer={footer(run)}>
        x
      </ResponsiveDialog>,
    )
    const primary = q<HTMLButtonElement>('[data-action=confirm]')!
    await act(async () => primary.click())
    expect(primary.getAttribute('aria-busy')).toBe('true')
    expect(primary.disabled).toBe(true)
    expect(q<HTMLButtonElement>('[data-action=print]')!.disabled).toBe(true)
    await act(async () => resolve())
    expect(primary.hasAttribute('aria-busy')).toBe(false)
  })

  it('respects dismissable=false on Escape', () => {
    setViewport(true)
    const onOpenChange = vi.fn()
    mount(<ResponsiveDialog open onOpenChange={onOpenChange} title='T' dismissable={false} />)
    act(() => {
      q('[role=dialog]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    })
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(q('[data-slot=dialog-close]')).toBeNull()
  })

  it('closes on Escape when dismissable', () => {
    setViewport(true)
    const onOpenChange = vi.fn()
    mount(<ResponsiveDialog open onOpenChange={onOpenChange} title='T' />)
    act(() => {
      q('[role=dialog]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})

describe('ResponsiveDialog — phone (< 768px)', () => {
  it('is a bottom sheet: handle, scrolling body, sticky footer with safe-area', () => {
    setViewport(false)
    mount(
      <ResponsiveDialog open onOpenChange={() => {}} title='Despacho' header={<div>stepper</div>} footer={footer()}>
        cuerpo
      </ResponsiveDialog>,
    )
    const dialog = q('[role=dialog]')!
    expect(dialog.dataset.variant).toBe('sheet')
    expect(dialog.className).toContain('max-h-[92dvh]')
    expect(dialog.className).toContain('bottom-0')
    expect(q('[data-slot=responsive-dialog-handle]')).not.toBeNull()
    expect(q('[data-slot=responsive-dialog-body]')!.className).toContain('overflow-y-auto')
    expect(q('[data-slot=dialog-footer]')!.className).toContain('safe-area-inset-bottom')
    // Primary first and full width, then one secondary + «⋯»; the rest is in the menu.
    expect(footerActions()).toEqual(['confirm', 'print'])
    expect(q('[data-action=confirm]')!.className).toContain('w-full')
    expect(q('[data-slot=responsive-dialog-more]')!.getAttribute('aria-label')).toBe('Más opciones')
    expect(q('[data-action=release]')).toBeNull()
  })

  it('shows leftovers full width when there is nothing to anchor «⋯» to', () => {
    setViewport(false)
    mount(
      <ResponsiveDialog
        open
        onOpenChange={() => {}}
        title='T'
        footer={{ destructive: [{ key: 'del', label: 'Eliminar', run: vi.fn() }] }}
      />,
    )
    expect(footerActions()).toEqual(['del'])
    expect(q('[data-action=del]')!.className).toContain('w-full')
    expect(q('[data-slot=responsive-dialog-more]')).toBeNull()
  })

  it('sheet and fullscreen shrink to stay above the on-screen keyboard', () => {
    setViewport(false)
    const real = Object.getOwnPropertyDescriptor(window, 'visualViewport')
    const vv = Object.assign(new EventTarget(), { height: window.innerHeight, offsetTop: 0 })
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: vv })
    const keyboard = (px: number) =>
      act(() => {
        vv.height = window.innerHeight - px
        vv.dispatchEvent(new Event('resize'))
      })
    try {
      mount(
        <ResponsiveDialog open onOpenChange={() => {}} title='T' mobile='fullscreen' footer={footer()}>
          x
        </ResponsiveDialog>,
      )
      const dialog = q('[role=dialog]')!
      expect(dialog.style.height).toBe('')
      keyboard(300)
      expect(dialog.style.height).toBe('calc(100dvh - 300px)')
      expect(dialog.style.maxHeight).toBe('calc(100dvh - 300px)')
      keyboard(0)
      expect(dialog.style.height).toBe('')
      act(() =>
        root!.render(
          <ResponsiveDialog open onOpenChange={() => {}} title='T' footer={footer()}>
            x
          </ResponsiveDialog>,
        ),
      )
      keyboard(300)
      expect(dialog.style.bottom).toBe('300px')
      expect(dialog.style.maxHeight).toBe('calc(92dvh - 300px)')
      expect(dialog.style.height).toBe('')
    } finally {
      if (real) Object.defineProperty(window, 'visualViewport', real)
      else delete (window as { visualViewport?: unknown }).visualViewport
    }
  })

  it('supports fullscreen and dialog on phones', () => {
    setViewport(false)
    mount(<ResponsiveDialog open onOpenChange={() => {}} title='T' mobile='fullscreen' />)
    expect(q('[role=dialog]')!.dataset.variant).toBe('fullscreen')
    expect(q('[role=dialog]')!.className).toContain('h-dvh')
  })
})

describe('Modal / FormModal on top of ResponsiveDialog', () => {
  it('Modal keeps rendering a custom footer node in the sticky footer', () => {
    setViewport(true)
    mount(
      <Modal open onOpenChange={() => {}} title='Edit' footer={<button data-testid='legacy'>Save</button>}>
        body
      </Modal>,
    )
    expect(q('[data-slot=dialog-footer] [data-testid=legacy]')).not.toBeNull()
    expect(q('[data-slot=dialog-title]')!.textContent).toBe('Edit')
  })

  it('FormModal wires submit to the form, busy state and cancel', () => {
    setViewport(true)
    const onOpenChange = vi.fn()
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault())
    mount(
      <FormModal open onOpenChange={onOpenChange} title='Nuevo cliente' onSubmit={onSubmit} submitText='Guardar' cancelText='Cancelar'>
        <input name='n' />
      </FormModal>,
    )
    const submit = q<HTMLButtonElement>('[data-action=submit]')!
    const form = q<HTMLFormElement>('form')!
    expect(submit.type).toBe('submit')
    expect(submit.getAttribute('form')).toBe(form.id)
    expect(submit.textContent).toBe('Guardar')
    expect(footerActions()).toEqual(['cancel', 'submit'])
    act(() => q<HTMLButtonElement>('[data-action=cancel]')!.click())
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('FormModal shows the submitting state and passes host footerExtra', () => {
    setViewport(true)
    mount(
      <FormModal
        open
        onOpenChange={() => {}}
        title='T'
        onSubmit={() => {}}
        isSubmitting
        footerExtra={[{ key: 'history', label: 'Ver historial', run: () => {} }]}
      />,
    )
    const submit = q<HTMLButtonElement>('[data-action=submit]')!
    expect(submit.disabled).toBe(true)
    expect(submit.getAttribute('aria-busy')).toBe('true')
    expect(footerActions()).toEqual(['history', 'cancel', 'submit'])
  })
})

describe('ResponsiveDialog — extensiones aditivas', () => {
  const esc = () =>
    act(() => {
      q('[role=dialog]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    })

  it('header y footer quedan fuera del contenedor con scroll', () => {
    setViewport(true)
    mount(
      <ResponsiveDialog open onOpenChange={() => {}} title='T' footer={footer()}>
        cuerpo
      </ResponsiveDialog>,
    )
    const body = q('[data-slot=responsive-dialog-body]')!
    expect(body.className).toContain('overflow-y-auto')
    expect(q('[data-slot=responsive-dialog-header]')!.className).toContain('shrink-0')
    expect(q('[data-slot=dialog-footer]')!.className).toContain('shrink-0')
    expect(body.contains(q('[data-slot=dialog-footer]'))).toBe(false)
    expect(body.contains(q('[data-slot=responsive-dialog-header]'))).toBe(false)
    expect(q('[role=dialog]')!.className).toContain('max-h-[90dvh]')
  })

  it('sizes nuevos mapean a max-w y los previos no cambian', () => {
    setViewport(true)
    const expected = { '2xl': 'md:max-w-2xl', '3xl': 'md:max-w-3xl', '5xl': 'md:max-w-5xl', '6xl': 'md:max-w-6xl', '7xl': 'md:max-w-7xl', xl: 'md:max-w-4xl', md: 'md:max-w-lg' } as const
    for (const [size, cls] of Object.entries(expected)) {
      mount(<ResponsiveDialog open onOpenChange={() => {}} title='T' size={size as keyof typeof expected} />)
      expect(q('[role=dialog]')!.className).toContain(cls)
      act(() => root?.unmount())
      host?.remove()
      document.body.innerHTML = ''
    }
  })

  it('pasa data-*, style, className y handlers a Content', () => {
    setViewport(true)
    const onEscapeKeyDown = vi.fn()
    const onOpenChange = vi.fn()
    mount(
      <ResponsiveDialog
        open
        onOpenChange={onOpenChange}
        title='T'
        onEscapeKeyDown={onEscapeKeyDown}
        contentProps={{ 'data-pos-scope': 'x', style: { zIndex: 77 }, className: 'extra-c' }}
      />,
    )
    const d = q('[role=dialog]')!
    expect(d.getAttribute('data-pos-scope')).toBe('x')
    expect(d.style.zIndex).toBe('77')
    expect(d.className).toContain('extra-c')
    expect(d.dataset.slot).toBe('responsive-dialog')
    esc()
    expect(onEscapeKeyDown).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('un handler que hace preventDefault evita el cierre; dismissable=false sigue mandando', () => {
    setViewport(true)
    const onOpenChange = vi.fn()
    mount(<ResponsiveDialog open onOpenChange={onOpenChange} title='T' onEscapeKeyDown={(e) => e.preventDefault()} />)
    esc()
    expect(onOpenChange).not.toHaveBeenCalled()
    act(() => root?.unmount())
    mount(<ResponsiveDialog open onOpenChange={onOpenChange} title='T' dismissable={false} onEscapeKeyDown={vi.fn()} />)
    esc()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('bodyFlush quita el padding del body', () => {
    setViewport(true)
    mount(<ResponsiveDialog open onOpenChange={() => {}} title='T' bodyFlush />)
    const cls = q('[data-slot=responsive-dialog-body]')!.className
    expect(cls).not.toContain('px-6')
    expect(cls).not.toContain('pb-4')
    expect(cls).toContain('overflow-y-auto')
  })

  it('footerLayout=between y footerClassName', () => {
    setViewport(true)
    mount(
      <ResponsiveDialog open onOpenChange={() => {}} title='T' footerLayout='between' footerClassName='my-foot' footer={footer()}>
        x
      </ResponsiveDialog>,
    )
    const f = q('[data-slot=dialog-footer]')!
    expect(f.className).toContain('my-foot')
    const row = f.firstElementChild as HTMLElement
    expect(row.className).toContain('justify-between')
    expect(row.className).not.toContain('justify-end')
    expect(footerActions()).toEqual(['release', 'history', 'print', 'label', 'confirm'])
    expect(row.lastElementChild!.getAttribute('data-action')).toBe('confirm')
  })

  it('footerContent respeta footerLayout y por defecto sigue justify-end', () => {
    setViewport(true)
    mount(<Modal open onOpenChange={() => {}} title='T' footer={<button>Atrás</button>} footerLayout='between' />)
    expect(q('[data-slot=dialog-footer]')!.innerHTML).toContain('md:justify-between')
    act(() => root?.unmount())
    mount(<Modal open onOpenChange={() => {}} title='T' footer={<button>x</button>} />)
    expect(q('[data-slot=dialog-footer]')!.innerHTML).toContain('md:justify-end')
  })

  it('FormModal acepta las extensiones', () => {
    setViewport(true)
    mount(<FormModal open onOpenChange={() => {}} onSubmit={() => {}} title='T' size='6xl' contentProps={{ 'data-x': '1' }} />)
    expect(q('[role=dialog]')!.className).toContain('md:max-w-6xl')
    expect(q('[role=dialog]')!.getAttribute('data-x')).toBe('1')
  })
})
