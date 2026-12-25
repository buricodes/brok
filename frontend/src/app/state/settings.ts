import { Store } from '@/lib/Store.ts';

interface SettingsState {
  page: string;
  visit: number;
  permissionsProblem: string;
}

class SettingsStore extends Store<SettingsState> {
  constructor() {
    super({ page: 'general', visit: 0, permissionsProblem: '' });
  }
  go = (page: string) => this.set({ ...this.state, page, visit: this.state.visit + 1 });
  noticePermissions = (permissionsProblem: string) => this.set({ ...this.state, permissionsProblem });
}

export const settingsStore = new SettingsStore();
