import type { Icon } from '../components/Icons';
import { useApp, type Tab } from './AppContext';

const TABS: [Tab, keyof typeof Icon][] = [['projects', 'grid'], ['contractors', 'hat'], ['vendors', 'truck'], ['gst', 'receipt'], ['more', 'dots']];

export function useTabs() {
  const { can } = useApp();
  return TABS.filter(([k]) => k === 'projects' || k === 'more' || (k === 'gst' ? can('gst') : can('parties')));
}
