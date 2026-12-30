import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { HeaderProvider, useHeader, usePageHeader } from '../HeaderContext';

function Title() {
  const { config } = useHeader();
  return <output aria-label="title">{config.title ?? ''}</output>;
}

function Inner({ embedded }: { embedded: boolean }) {
  usePageHeader({ title: 'Community Feed' }, { enabled: !embedded });
  return null;
}

function Outer({ embedded }: { embedded: boolean }) {
  usePageHeader({ title: 'WIGG Dashboard' });
  const [showInner, setShowInner] = useState(true);
  return (
    <>
      {showInner && <Inner embedded={embedded} />}
      <button onClick={() => setShowInner(false)}>hide inner</button>
    </>
  );
}

it('keeps the outer page title when an embedded page comes and goes', () => {
  render(
    <HeaderProvider>
      <Outer embedded />
      <Title />
    </HeaderProvider>,
  );
  expect(screen.getByLabelText('title').textContent).toBe('WIGG Dashboard');
  fireEvent.click(screen.getByRole('button', { name: 'hide inner' }));
  expect(screen.getByLabelText('title').textContent).toBe('WIGG Dashboard');
});

it('still lets a page set the header on its own', () => {
  render(
    <HeaderProvider>
      <Inner embedded={false} />
      <Title />
    </HeaderProvider>,
  );
  expect(screen.getByLabelText('title').textContent).toBe('Community Feed');
});
