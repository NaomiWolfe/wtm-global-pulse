import { AmbassadorMap } from "./components/AmbassadorMap";

function App() {
  return (
    <div className="flex h-screen w-screen flex-col">
      <header className="flex h-14 shrink-0 items-center border-b border-neutral-200 bg-white px-6 shadow-sm">
        <h1 className="text-2xl font-bold tracking-tight text-wtm-blue flex items-center">
          <img src="/images/logo.png" className="h-10" alt="Women Techmakers Global Pulse" />
          <span aria-hidden="true">Global Pulse</span>
        </h1>
        <div id="header-filter-slot" className="ml-auto flex items-center" />
      </header>
      <main className="relative flex-1 overflow-hidden">
        <AmbassadorMap />
      </main>
    </div>
  );
}

export default App;
