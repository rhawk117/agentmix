# agentmix

Procedural dance music that reacts to events you name. Give it a genre and a seed and it writes a track; bind your own events to reactions such as build-ups, fills and muffles, and a reactive mixer steers the music as they fire.

The package is backend-neutral: it produces a score and never plays audio itself. `agentmix-strudel` plays that score with [Strudel](https://strudel.cc).

```ts
import { createRng, steps } from 'agentmix';

const rng = createRng('0l2hz3');
const groove = steps(rng.pick(['x...x...x...x...', 'x.....x...x.....']));
```

The full API is being built; see the [plan](https://github.com/rhawk117/agentmix/blob/main/docs/plan.md).

## License

Apache-2.0
