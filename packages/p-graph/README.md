# p-graph

Run synchronous or asynchronous tasks in dependency order, with optional concurrency limits and task priorities. Independent tasks can run in parallel, while dependent tasks wait for their prerequisites to complete.

[`beachball`](https://www.npmjs.com/package/beachball) uses this library to coordinate package publishing, but it can be used independently for other dependency-driven workflows.

## Install

```
$ npm install p-graph
```

## Usage

The `PGraph` class takes in a map (or record) of nodes and a list of dependencies.

```ts
import { PGraph, type DependencyList, type PGraphNodeRecord } from 'p-graph';

// Mapping from node IDs to definitions (can be either an object or map).
// `run` functions can be sync or async. Nodes can optionally define a `priority`.
// (Alternatively, you can omit the `run` functions here and specify a single
// function to `pGraph.run()`.)
const nodeMap: PGraphNodeRecord = {
  putOnShirt: { run: () => console.log('put on your shirt') },
  putOnShorts: { run: () => console.log('put on your shorts') },
  putOnJacket: { run: () => console.log('put on your jacket') },
  putOnShoes: { run: () => console.log('put on your shoes') },
  tieShoes: { run: () => console.log('tie your shoes') },
};

// List of tuples describing dependencies (edges) between node IDs:
// the first task must complete before the second one begins.
const dependencies: DependencyList = [
  // You need to put your shoes on before you tie them!
  ['putOnShoes', 'tieShoes'],
  ['putOnShirt', 'putOnJacket'],
  ['putOnShorts', 'putOnJacket'],
  ['putOnShorts', 'putOnShoes'],
];

// Run the tasks (log to console) in dependency order
await new PGraph(nodeMap, dependencies).run();

// Alternative API: reuse a single run() function
const simpleNodeMap: PGraphNodeRecord = {
  putOnShirt: {},
  putOnShorts: {},
  putOnJacket: {},
  putOnShoes: {},
  tieShoes: {},
};
await new PGraph(simpleNodeMap, dependencies).run({
  run: taskId => console.log(taskId),
});
```

If a task fails, the graph will throw a `PGraphError` wrapping the original error(s). See `run()` comments for more details about the error behavior in different cases.

### Concurrency

The `concurrency` option to `run()` limits the number of tasks in progress at once, for example to avoid CPU overload. If no `concurrency` option is set, concurrency is unlimited and tasks run as soon as they are unblocked.

```js
await new PGraph(nodeMap, dependencies).run({ concurrency: 3 });
```

### Priority

Without priorities, ready tasks are scheduled in FIFO order, starting with dependency-free tasks in their input order. To influence scheduling when concurrency is limited, set `priority` on task nodes (default: `0`). The scheduler favors ready tasks with higher cumulative priority: a node's own priority plus the highest positive cumulative priority of its dependents, if any. This also favors prerequisites of high-priority tasks. Dependencies always take precedence.

```ts
const priorityNodes: PGraphNodeRecord = {
  highPri: { run: () => Promise.resolve(), priority: 10 },
  lowPri: { run: () => Promise.resolve(), priority: 1 },
  unspecified: { run: () => Promise.resolve() }, // treated as 0
};

await new PGraph(priorityNodes, []).run({ concurrency: 1 });
```

## Breaking changes in v2

- The default export function and the `pGraph` function have been removed. Use `new PGraph()` instead.
- If a task fails, `run()` will reject with a single `PGraphError` instead of an array of errors. The original errors are available under `pGraphError.errors`. (Note a regular `Error` may also be thrown if initial validation fails. `PGraphError` is exported for `instanceof` checks.)
