import { create } from 'zustand';

type UiState = {
  connectionDetailsOpen: boolean;
  toggleConnectionDetails: () => void;
};

export const useUiStore = create<UiState>((set) => ({
  connectionDetailsOpen: false,
  toggleConnectionDetails: () => set((state) => ({ connectionDetailsOpen: !state.connectionDetailsOpen })),
}));
