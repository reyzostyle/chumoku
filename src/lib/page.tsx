import { Suspense, lazy, useState, type ComponentType, type ReactElement } from 'react';

// A page in a file of its own. main.tsx waits for the one it is about to show,
// so what was already on the screen is never swapped for nothing.
export function page<P extends object>(get: () => Promise<ComponentType<P>>) {
  let ready: ComponentType<P> | null = null;
  const load = () => get().then(c => { ready = c; return { default: c }; });
  const Later = lazy(load) as unknown as ComponentType<P>;
  const Shown = (props: P): ReactElement => { const [Now] = useState(() => ready); return Now ? <Now {...props} /> : <Suspense fallback={null}><Later {...props} /></Suspense>; };
  return Object.assign(Shown, { load });
}
