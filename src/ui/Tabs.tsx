import type { ComponentChildren } from 'preact';

interface Props {
  tabs: { id: string; label: string; badge?: number }[];
  active: string;
  onChange: (id: string) => void;
  children: ComponentChildren;
}

/** Tab sederhana di dalam lembar. */
export function Tabs({ tabs, active, onChange, children }: Props) {
  return (
    <div class="tabs-wrap">
      <div class="tabs" role="tablist">
        {tabs.map((x) => (
          <button role="tab" aria-selected={active === x.id} class={active === x.id ? 'on' : ''} onClick={() => onChange(x.id)}>
            {x.label}{!!x.badge && <span class="badge inline">{x.badge}</span>}
          </button>
        ))}
      </div>
      <div class="tab-body">{children}</div>
    </div>
  );
}
