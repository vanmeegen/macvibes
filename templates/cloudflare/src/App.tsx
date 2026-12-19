import { observer } from 'mobx-react-lite';
import type { ScoresStore } from './models/ScoresStore';

export const App = observer(({ store }: { store: ScoresStore }) => (
  <main className="app">
    <h1>Highscores</h1>
    <form
      className="app__form"
      onSubmit={(event) => {
        event.preventDefault();
        void store.submit();
      }}
    >
      <input
        type="text"
        value={store.player}
        placeholder="Name"
        onChange={(event) => store.setPlayer(event.target.value)}
      />
      <input
        type="number"
        value={store.points}
        placeholder="Punkte"
        min={0}
        onChange={(event) => store.setPoints(event.target.value)}
      />
      <button type="submit" disabled={!store.canSubmit}>
        Eintragen
      </button>
    </form>
    {store.error !== null && (
      <p className="app__error" role="alert">
        {store.error}
      </p>
    )}
    {store.loading && store.scores.length === 0 ? (
      <p className="app__hint">Lade Highscores …</p>
    ) : store.scores.length === 0 ? (
      <p className="app__hint">Noch keine Einträge.</p>
    ) : (
      <ol className="app__list">
        {store.scores.map((score) => (
          <li key={score.id}>
            <span>{score.player}</span>
            <span className="app__points">{score.points}</span>
          </li>
        ))}
      </ol>
    )}
  </main>
));
