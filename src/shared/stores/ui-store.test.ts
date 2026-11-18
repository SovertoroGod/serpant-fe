import { beforeEach, expect, it } from 'vitest';
import { useUiStore } from './ui-store';

beforeEach(() => useUiStore.setState({ connectionDetailsOpen: false }));

it('toggles connection details without persisting application data', () => {
  expect(useUiStore.getState().connectionDetailsOpen).toBe(false);
  useUiStore.getState().toggleConnectionDetails();
  expect(useUiStore.getState().connectionDetailsOpen).toBe(true);
  useUiStore.getState().toggleConnectionDetails();
  expect(useUiStore.getState().connectionDetailsOpen).toBe(false);
});
