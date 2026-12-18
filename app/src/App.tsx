import { BottomNav, Fab, Header, RoleBar, SheetHost, Toast } from './components/Chrome';
import { useApp } from './state/AppContext';
import { useTabs } from './state/useTabs';
import { ClientDashboard } from './views/ClientDashboard';
import { LoginView } from './views/Login';
import { SearchView } from './views/Search';
import { GstView } from './views/Gst';
import { MoreView } from './views/More';
import { PartiesView, PartyView } from './views/Parties';
import { ProjectsView, ProjectView } from './views/Projects';

function Body() {
  const { data, me, nav } = useApp();
  const tabs = useTabs();
  if (nav.q.trim() && me.role !== 'client') return <SearchView />;
  const tab = tabs.some(([k]) => k === nav.tab) ? nav.tab : 'projects';
  if (tab === 'projects' && me.role === 'client') return <ClientDashboard />;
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
