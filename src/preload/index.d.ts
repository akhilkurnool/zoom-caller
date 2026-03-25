declare global {
  interface Window {
    electronAPI: {
      getSettings: () => Promise<{ launchAtLogin: boolean }>;
      quit: () => void;
    };
  }
}

export {};
