import { BottomNav, Fab, Header, RoleBar, SheetHost, Toast } from './components/Chrome';
import { useApp } from './state/AppContext';
import { useTabs } from './state/useTabs';
import { LoginView } from './views/Login';
import { GstView } from './views/Gst';
import { MoreView } from './views/More';
import { PartiesView, PartyView } from './views/Parties';
import { ProjectsView, ProjectView } from './views/Projects';

function Body() {
  const { data, nav } = useApp();
  const tabs = useTabs();
  const tab = tabs.some(([k]) => k === nav.tab) ? nav.tab : 'projects';
  if (tab === 'projects') {
    const p = nav.pid ? data.projects.find(x => x.id === nav.pid) : undefined;
    return p ? <ProjectView p={p} /> : <ProjectsView />;
  }
  if (tab === 'contractors' || tab === 'vendors') {
    const q = nav.qid ? data.parties.find(x => x.id === nav.qid) : undefined;
    return q ? <PartyView q={q} /> : <PartiesView type={tab === 'contractors' ? 'contractor' : 'vendor'} />;
  }
  if (tab === 'gst') return <GstView />;
  return <MoreView />;
}

export default function App() {
  const { loggedIn } = useApp();
  if (!loggedIn) return <><LoginView /><Toast /></>;
  return (
    <>
      <div className="wrap">
        <Header />
        <RoleBar />
        <Body />
      </div>
      <Fab />
      <BottomNav />
      <SheetHost />
      <Toast />
    </>
  );
}
