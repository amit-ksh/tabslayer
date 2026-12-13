import { useEffect } from 'react';
import { useGame } from '../../ui/store';
import { Onboarding, Title } from '../../ui/screens/Intro';
import { Summoning } from '../../ui/screens/Summoning';
import { ArenaScreen } from '../../ui/screens/Arena';
import { End } from '../../ui/screens/End';

export default function App() {
  const screen = useGame((s) => s.screen);

  useEffect(() => {
    void useGame.getState().init();
    // Browser sync: keep the battle in step with what happens in the real tab strip.
    const onRemoved = (id: number) => useGame.getState().syncTab(id, { removed: true });
    const onUpdated = (id: number, info: { audible?: boolean; mutedInfo?: { muted: boolean }; discarded?: boolean }) => {
      const change: Record<string, boolean> = {};
      if (info.audible !== undefined) change.audible = info.audible;
      if (info.mutedInfo) change.muted = info.mutedInfo.muted;
      if (info.discarded !== undefined) change.discarded = info.discarded;
      if (Object.keys(change).length) useGame.getState().syncTab(id, change);
    };
    const onActivated = ({ tabId }: { tabId: number }) => {
      const b = useGame.getState().battle;
      if (!b) return;
      for (const t of Object.values(b.tabs)) if (t.active && t.id !== tabId) useGame.getState().syncTab(t.id, { active: false });
      useGame.getState().syncTab(tabId, { active: true });
    };
    browser.tabs.onRemoved.addListener(onRemoved);
    browser.tabs.onUpdated.addListener(onUpdated);
    browser.tabs.onActivated.addListener(onActivated);
    return () => {
      browser.tabs.onRemoved.removeListener(onRemoved);
      browser.tabs.onUpdated.removeListener(onUpdated);
      browser.tabs.onActivated.removeListener(onActivated);
    };
  }, []);

  switch (screen) {
    case 'loading':
      return <p className="p-5 font-pixel text-[10px] text-mist">LOADING...</p>;
    case 'onboarding':
      return <Onboarding />;
    case 'title':
      return <Title />;
    case 'summoning':
      return <Summoning />;
    case 'arena':
      return <ArenaScreen />;
    case 'end':
      return <End />;
  }
}
