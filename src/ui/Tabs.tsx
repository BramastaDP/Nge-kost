import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';

interface Props {
  tabs: { id: string; label: string; badge?: number }[];
  active: string;
  onChange: (id: string) => void;
  children: ComponentChildren;
}

/** Tab sederhana di dalam lembar. */
export function Tabs({ tabs, active, onChange, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  // Beri petunjuk (pudar di tepi kanan) bila masih ada tab di luar layar.
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const check = () => setMore(el.scrollWidth > el.clientWidth + 2 && el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    check();
    el.addEventListener('scroll', check, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null;
    ro?.observe(el);
    return () => { el.removeEventListener('scroll', check); ro?.disconnect(); };
  }, [tabs.length]);
  useEffect(() => { ref.current?.querySelector<HTMLElement>('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [active]);
  return (
    <div class="tabs-wrap">
      <div ref={ref} class={`tabs${more ? ' more' : ''}`} role="tablist">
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
