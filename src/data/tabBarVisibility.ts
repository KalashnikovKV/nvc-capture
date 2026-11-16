import { createStore } from '@/utils';

// The scan screen hides the tabs while a take is recorded or saved, so a tap on a tab
// cannot leave the camera halfway through a recording.
const tabBarHidden = createStore(false);

export const setTabBarHidden = tabBarHidden.set;
export const useTabBarHidden = tabBarHidden.use;
