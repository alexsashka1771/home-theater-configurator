import type { Catalog } from "@/domain/configurator";

let localQueue: Promise<unknown> = Promise.resolve();

export async function withDemoSession<T>(action: () => Promise<T>): Promise<T> {
  if (navigator.locks) return await navigator.locks.request("kinoplan-demo-session", action);

  const task = localQueue.then(action);
  localQueue = task.catch(() => undefined);
  return task;
}

export async function openDemoSession(): Promise<Catalog> {
  const response = await fetch("/api/demo", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "open" }),
  });
  const data = await response.json() as { catalog?: Catalog };
  if (!response.ok || !data.catalog) throw new Error("Demo session unavailable");
  return data.catalog;
}
