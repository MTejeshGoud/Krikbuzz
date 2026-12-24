
function App() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-slate-800 px-6 py-4">
        <h1 className="text-2xl font-bold text-green-400">
          Krikbuzz
        </h1>
        <p className="text-sm text-slate-400">
          Cricket. Community. Live.
        </p>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8">
          <span className="text-sm font-semibold text-green-400">
            YOUR CRICKET COMMUNITY
          </span>

          <h2 className="mt-3 text-3xl font-bold">
            Welcome to Krikbuzz Live
          </h2>

          <p className="mt-3 text-slate-400">
            Follow live matches, predict outcomes,
            chat with fans and experience cricket together.
          </p>

          <button className="mt-6 rounded-lg bg-green-500 px-5 py-3 font-semibold text-slate-950 hover:bg-green-400">
            Explore Matches
          </button>
        </div>
      </main>
    </div>
  );
}

export default App;
