// Thin request/response wrapper around clusterWorker.js so the rest of the
// app can call it like a normal async API instead of handling postMessage
// plumbing directly.
export function createClusterWorkerClient() {
  const worker = new Worker(new URL('./clusterWorker.js', import.meta.url), { type: 'module' });
  let nextId = 0;
  const pending = new Map();

  worker.onmessage = (event) => {
    const { id, payload, error } = event.data;
    const resolver = pending.get(id);
    if (!resolver) return;
    pending.delete(id);
    if (error) resolver.reject(new Error(error));
    else resolver.resolve(payload);
  };

  function call(type, payload) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      worker.postMessage({ type, id, payload });
    });
  }

  return {
    load: (points, options) => call('load', { points, options }),
    getClusters: (bbox, zoom) => call('getClusters', { bbox, zoom }),
    getClusterExpansionZoom: (clusterId) => call('getClusterExpansionZoom', { clusterId }),
    getFirstPointZoom: (clusterId, zoom) => call('getFirstPointZoom', { clusterId, zoom }),
    getLeaves: (clusterId, limit) => call('getLeaves', { clusterId, limit }),
    terminate: () => worker.terminate(),
  };
}
