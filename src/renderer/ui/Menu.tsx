import { Glass, material } from '../glass/Glass'
import { Symbol, type SymbolName } from './symbols'

export type MenuEntry =
  | '-'
  | {
      label: string
      icon?: SymbolName
      shortcut?: string
      checked?: boolean
      disabled?: boolean
      danger?: boolean
      run?: () => void
    }

export function MenuList({ entries, close }: { entries: MenuEntry[]; close: () => void }) {
  const iconColumn = entries.some((e) => e !== '-' && (e.icon || e.checked !== undefined))
  return (
    <div role="menu">
      {entries.map((entry, i) =>
        entry === '-' ? (
          <div key={i} className="menu-separator" role="separator" />
        ) : (
          <button
            key={i}
            role="menuitem"
            className={`menu-item${entry.danger ? ' danger' : ''}`}
            disabled={entry.disabled}
            onClick={() => {
              close()
              entry.run?.()
            }}
          >
            {iconColumn && (
              <span className="menu-icon">
                {entry.checked ? <Symbol name="check" /> : entry.icon && <Symbol name={entry.icon} />}
              </span>
            )}
            <span className="menu-label">{entry.label}</span>
            {entry.shortcut && <kbd>{entry.shortcut}</kbd>}
          </button>
        )
      )}
    </div>
  )
}

export function GlassMenu({ entries, close, dark, style, className = '' }: {
  entries: MenuEntry[]
  close: () => void
  dark: boolean
  style: React.CSSProperties
  className?: string
}) {
  return (
    <Glass glass={material('menu', dark)} className={`menu ${className}`} style={style} data-hit data-popup>
      <MenuList entries={entries} close={close} />
    </Glass>
  )
}
